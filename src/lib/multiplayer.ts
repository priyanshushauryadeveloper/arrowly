import { io, Socket } from 'socket.io-client';

export type MatchStatus = 'WAITING' | 'PLAYING' | 'FINISHED';

export interface PlayerState {
    id: string;
    username: string;
    avatarUrl?: string;
    moves: number;
    hearts: number;
    escapedCount: number;
    isFinished: boolean;
    isEliminated: boolean;
    connected: boolean;
}

export interface MatchState {
    id: string;
    seed: number;
    levelIndex: number;
    targetMoves: number;
    status: MatchStatus;
    startedAt: number;
    players: PlayerState[];
}

class MultiplayerClient {
    socket: Socket | null = null;
    matchState: MatchState | null = null;
    myPlayerId: string | null = null;
    
    // Callbacks
    onMatchFound?: (state: MatchState) => void;
    onPlayerProgress?: (data: any) => void;
    onMatchComplete?: (data: any) => void;
    onOpponentDisconnected?: () => void;
    onOpponentReconnected?: () => void;
    onError?: (msg: string) => void;

    connect(username: string) {
        if (!this.socket) {
            const serverUrl = (import.meta as any).env?.VITE_SERVER_URL || undefined;
            this.socket = io(serverUrl, {
                transports: ['websocket', 'polling']
            });
            this.setupListeners();
        }
    }

    private setupListeners() {
        if (!this.socket) return;
        
        this.socket.on('match_found', (state: MatchState) => {
            this.matchState = state;
            this.myPlayerId = this.socket!.id;
            if (this.onMatchFound) this.onMatchFound(state);
        });

        this.socket.on('match_restored', (state: MatchState) => {
            this.matchState = state;
            if (this.onMatchFound) this.onMatchFound(state);
        });

        this.socket.on('player_progress', (data: any) => {
            if (this.matchState) {
                const player = this.matchState.players.find(p => p.id === data.playerId);
                if (player) {
                    player.moves = data.moves;
                    player.escapedCount = data.escapedCount;
                    player.hearts = data.hearts;
                    player.isEliminated = data.isEliminated || false;
                }
            }
            if (this.onPlayerProgress) this.onPlayerProgress(data);
        });

        this.socket.on('match_complete', (data: any) => {
            if (this.matchState) this.matchState.status = 'FINISHED';
            if (this.onMatchComplete) this.onMatchComplete(data);
        });

        this.socket.on('opponent_disconnected', () => {
            if (this.matchState) {
                const opponent = this.matchState.players.find(p => p.id !== this.myPlayerId);
                if (opponent) opponent.connected = false;
            }
            if (this.onOpponentDisconnected) this.onOpponentDisconnected();
        });

        this.socket.on('opponent_reconnected', () => {
            if (this.matchState) {
                const opponent = this.matchState.players.find(p => p.id !== this.myPlayerId);
                if (opponent) opponent.connected = true;
            }
            if (this.onOpponentReconnected) this.onOpponentReconnected();
        });

        this.socket.on('match_error', (data: { message: string }) => {
            if (this.onError) this.onError(data.message);
        });
    }

    joinQuickMatch(username: string, avatarUrl?: string) {
        this.connect(username);
        this.socket?.emit('join_quick_match', { username, avatarUrl });
    }

    cancelQuickMatch() {
        this.socket?.emit('cancel_quick_match');
    }

    createPrivateMatch(username: string, avatarUrl?: string) {
        this.connect(username);
        this.socket?.emit('create_private_match', { username, avatarUrl });
    }

    joinPrivateMatch(matchId: string, username: string, avatarUrl?: string) {
        this.connect(username);
        this.socket?.emit('join_private_match', { matchId, username, avatarUrl });
    }

    makeMove(arrowId: string, moveNumber: number) {
        this.socket?.emit('make_move', { arrowId, moveNumber });
    }

    requestRematch() {
        this.socket?.emit('rematch_request');
    }

    disconnect() {
        this.socket?.disconnect();
        this.socket = null;
        this.matchState = null;
    }
}

export const multiplayer = new MultiplayerClient();
