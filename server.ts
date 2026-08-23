import express from 'express';
import path from 'path';
import { createServer } from 'http';
import { Server, Socket } from 'socket.io';
import { createServer as createViteServer } from 'vite';
import { generateLevel, canShapeEscape } from './src/lib/levelGenerator';
import { Shape } from './src/lib/types';

const PORT = process.env.PORT ? parseInt(process.env.PORT) : 3000;

interface MatchState {
    id: string;
    players: {
        id: string;
        username: string;
        avatarUrl?: string;
        socketId: string;
        moves: number;
        hearts: number;
        escapedShapes: Set<string>;
        isFinished: boolean;
        isEliminated: boolean;
        connected: boolean;
        finishedAt?: number;
    }[];
    seed: number;
    levelIndex: number;
    targetMoves: number;
    status: 'WAITING' | 'PLAYING' | 'FINISHED';
    startedAt?: number;
}

const matches = new Map<string, MatchState>();
const quickQueue: { socketId: string, username: string, avatarUrl?: string }[] = [];

async function startServer() {
    const app = express();
    const server = createServer(app);
    const io = new Server(server, { cors: { origin: '*' } });

    app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

    io.on('connection', (socket: Socket) => {
        console.log('Player connected:', socket.id);

        let currentMatchId: string | null = null;
        let username = 'Guest';

        
        function getMatchId() {
            if (currentMatchId) return currentMatchId;
            for (const [id, match] of matches.entries()) {
                if (match.players.some(p => p.socketId === socket.id)) return id;
            }
            return null;
        }
        socket.on('join_quick_match', (data: { username: string, avatarUrl?: string }) => {
            username = data.username || 'Guest';
            quickQueue.push({ socketId: socket.id, username, avatarUrl: data.avatarUrl });
            checkQueue();
        });

        socket.on('cancel_quick_match', () => {
            const index = quickQueue.findIndex(p => p.socketId === socket.id);
            if (index !== -1) quickQueue.splice(index, 1);
        });

        socket.on('create_private_match', (data: { username: string, avatarUrl?: string }) => {
            username = data.username || 'Guest';
            const matchId = Math.random().toString(36).substring(2, 8).toUpperCase();
            
            const match: MatchState = {
                id: matchId,
                players: [{
                    id: socket.id,
                    username,
                    avatarUrl: data.avatarUrl,
                    socketId: socket.id,
                    moves: 0,
                    hearts: 3,
                    escapedShapes: new Set(),
                    isFinished: false,
                    isEliminated: false,
                    connected: true
                }],
                seed: Math.floor(Math.random() * 1000000),
                levelIndex: Math.floor(Math.random() * 10) + 10, // Random multiplayer difficulty
                targetMoves: 0, // will set later
                status: 'WAITING'
            };
            matches.set(matchId, match);
            currentMatchId = matchId;
            socket.join(matchId);
            socket.emit('match_created', { matchId });
        });

        socket.on('join_private_match', (data: { matchId: string, username: string, avatarUrl?: string }) => {
            username = data.username || 'Guest';
            const matchId = data.matchId.toUpperCase();
            const match = matches.get(matchId);
            
            if (!match) {
                socket.emit('match_error', { message: 'Room not found' });
                return;
            }
            if (match.status !== 'WAITING' && !match.players.find(p => p.socketId === socket.id)) {
                socket.emit('match_error', { message: 'Match already started' });
                return;
            }

            const existingPlayer = match.players.find(p => p.socketId === socket.id);
            if (!existingPlayer) {
                if (match.players.length >= 2) {
                    socket.emit('match_error', { message: 'Room is full' });
                    return;
                }
                match.players.push({
                    id: socket.id,
                    username,
                    avatarUrl: data.avatarUrl,
                    socketId: socket.id,
                    moves: 0,
                    hearts: 3,
                    escapedShapes: new Set(),
                    isFinished: false,
                    isEliminated: false,
                    connected: true
                });
            }

            currentMatchId = matchId;
            socket.join(matchId);
            
            if (match.players.length === 2 && match.status === 'WAITING') {
                startMatch(matchId);
            }
        });

        socket.on('rejoin_match', (data: { matchId: string, playerId: string }) => {
            const matchId = data.matchId;
            const match = matches.get(matchId);
            if (match) {
                const player = match.players.find(p => p.id === data.playerId);
                if (player) {
                    player.socketId = socket.id;
                    player.connected = true;
                    currentMatchId = matchId;
                    socket.join(matchId);
                    
                    socket.emit('match_restored', getSafeMatchState(match));
                    socket.to(matchId).emit('opponent_reconnected', { playerId: player.id });
                }
            }
        });

        socket.on('make_move', (data: { arrowId: string, moveNumber: number }) => {
            const activeMatchId = getMatchId(); if (!activeMatchId) return; const match = matches.get(activeMatchId);
            if (!match || match.status !== 'PLAYING') return;

            const player = match.players.find(p => p.socketId === socket.id);
            if (!player || player.isFinished || player.isEliminated || player.hearts <= 0) return;

            const levelData = generateLevel(match.levelIndex, match.seed);
            const shape = levelData.shapes.find(s => s.id === data.arrowId);
            
            if (!shape || player.escapedShapes.has(data.arrowId)) {
                // Invalid or already removed
                return;
            }

            const isClear = canShapeEscape(shape, levelData.shapes, levelData.size, player.escapedShapes);
            player.moves++;

            if (isClear) {
                player.escapedShapes.add(data.arrowId);
                
                // Broadcast successful move
                io.to(activeMatchId).emit('player_progress', {
                    playerId: player.id,
                    arrowId: data.arrowId,
                    moves: player.moves,
                    escapedCount: player.escapedShapes.size,
                    totalShapes: levelData.shapes.length,
                    hearts: player.hearts
                });

                if (player.escapedShapes.size === levelData.shapes.length) {
                    player.isFinished = true;
                    player.finishedAt = Date.now();
                    checkMatchCompletion(match);
                }
            } else {
                player.hearts--;
                if (player.hearts <= 0) {
                    player.isEliminated = true;
                    player.finishedAt = Date.now();
                }

                io.to(activeMatchId).emit('player_progress', {
                    playerId: player.id,
                    arrowId: null, // Indicates failure
                    moves: player.moves,
                    escapedCount: player.escapedShapes.size,
                    totalShapes: levelData.shapes.length,
                    hearts: player.hearts,
                    isEliminated: player.isEliminated
                });

                if (player.isEliminated) {
                    checkMatchCompletion(match);
                }
            }
        });

        socket.on('rematch_request', () => {
            const activeMatchId = getMatchId(); if (!activeMatchId) return; const match = matches.get(activeMatchId);
            if (!match || match.status !== 'FINISHED') return;

            // Reset match for rematch
            match.seed = Math.floor(Math.random() * 1000000);
            match.levelIndex = Math.floor(Math.random() * 10) + 10;
            match.status = 'WAITING';
            match.players.forEach(p => {
                p.moves = 0;
                p.hearts = 3;
                p.escapedShapes.clear();
                p.isFinished = false;
                p.isEliminated = false;
                p.finishedAt = undefined;
            });
            startMatch(activeMatchId || currentMatchId || '');
        });

        socket.on('disconnect', () => {
            const index = quickQueue.findIndex(p => p.socketId === socket.id);
            if (index !== -1) quickQueue.splice(index, 1);

            const activeMatchId = getMatchId(); if (activeMatchId) { const match = matches.get(activeMatchId);
                if (match) {
                    const player = match.players.find(p => p.socketId === socket.id);
                    if (player) {
                        player.connected = false;
                        socket.to(activeMatchId || currentMatchId || '').emit('opponent_disconnected', { playerId: player.id });

                        // If both disconnected, clean up match eventually (not immediately for reconnect grace)
                        setTimeout(() => {
                            const stillMatch = matches.get(activeMatchId!);
                            if (stillMatch && !stillMatch.players.some(p => p.connected)) {
                                matches.delete(activeMatchId!);
                            }
                        }, 30000);
                    }
                }
            }
        });

        function checkQueue() {
            if (quickQueue.length >= 2) {
                const p1 = quickQueue.shift()!;
                const p2 = quickQueue.shift()!;
                const matchId = 'QM_' + Math.random().toString(36).substring(2, 8);
                
                const match: MatchState = {
                    id: matchId,
                    players: [
                        { id: p1.socketId, username: p1.username, avatarUrl: p1.avatarUrl, socketId: p1.socketId, moves: 0, hearts: 3, escapedShapes: new Set(), isFinished: false, isEliminated: false, connected: true },
                        { id: p2.socketId, username: p2.username, avatarUrl: p2.avatarUrl, socketId: p2.socketId, moves: 0, hearts: 3, escapedShapes: new Set(), isFinished: false, isEliminated: false, connected: true }
                    ],
                    seed: Math.floor(Math.random() * 1000000),
                    levelIndex: Math.floor(Math.random() * 10) + 10,
                    targetMoves: 0,
                    status: 'WAITING'
                };
                matches.set(matchId, match);
                
                io.sockets.sockets.get(p1.socketId)?.join(matchId);
                io.sockets.sockets.get(p2.socketId)?.join(matchId);
                
                startMatch(matchId);
            }
        }
    });

    function startMatch(matchId: string) {
        const match = matches.get(matchId);
        if (!match) return;
        
        const levelData = generateLevel(match.levelIndex, match.seed);
        match.targetMoves = levelData.targetMoves || levelData.shapes.length;
        match.status = 'PLAYING';
        match.startedAt = Date.now();

        io.to(matchId).emit('match_found', getSafeMatchState(match));
    }

    function checkMatchCompletion(match: MatchState) {
        if (match.players.every(p => p.isFinished || p.isEliminated)) {
            match.status = 'FINISHED';
            
            let winnerId = null;
            const p1 = match.players[0];
            const p2 = match.players[1];

            if (p1.isFinished && !p2.isFinished) winnerId = p1.id;
            else if (!p1.isFinished && p2.isFinished) winnerId = p2.id;
            else if (p1.isFinished && p2.isFinished) {
                if (p1.finishedAt! < p2.finishedAt!) winnerId = p1.id;
                else if (p2.finishedAt! < p1.finishedAt!) winnerId = p2.id;
                else winnerId = (p1.moves <= p2.moves) ? p1.id : p2.id; // tie breaker
            }

            io.to(match.id).emit('match_complete', {
                winnerId,
                players: match.players.map(p => ({
                    id: p.id,
                    username: p.username,
                avatarUrl: p.avatarUrl,
                moves: p.moves,
                    isFinished: p.isFinished,
                    isEliminated: p.isEliminated,
                    time: p.finishedAt ? p.finishedAt - (match.startedAt || 0) : 0
                }))
            });
        }
    }

    function getSafeMatchState(match: MatchState) {
        return {
            id: match.id,
            seed: match.seed,
            levelIndex: match.levelIndex,
            targetMoves: match.targetMoves,
            status: match.status,
            startedAt: match.startedAt,
            players: match.players.map(p => ({
                id: p.id,
                username: p.username,
                avatarUrl: p.avatarUrl,
                moves: p.moves,
                hearts: p.hearts,
                escapedCount: p.escapedShapes.size,
                isFinished: p.isFinished,
                isEliminated: p.isEliminated,
                connected: p.connected
            }))
        };
    }

    if (process.env.NODE_ENV !== "production") {
        const vite = await createViteServer({
            server: { middlewareMode: true },
            appType: "spa",
        });
        app.use(vite.middlewares);
    } else {
        const distPath = path.join(process.cwd(), 'dist');
        app.use(express.static(distPath));
        app.get('*all', (req, res) => {
            res.sendFile(path.join(distPath, 'index.html'));
        });
    }

    server.listen(PORT, "0.0.0.0", () => {
        console.log(`Server running on http://localhost:${PORT}`);
    });
}

startServer();
