import { LevelData, Shape, Point, Direction } from './types';
import { RNG } from './rng';

export type MaskFn = (u: number, v: number) => boolean;

export function getMaskForLevel(levelIndex: number): MaskFn {
    const patterns: MaskFn[] = [
        (u, v) => true, // 0 Full block
        (u, v) => Math.abs(u - 0.5) + Math.abs(v - 0.5) <= 0.55, // 1 Diamond
        (u, v) => Math.abs(u - 0.5) < 0.2 || Math.abs(v - 0.5) < 0.2, // 2 Cross
        (u, v) => Math.abs(u - v) < 0.2 || Math.abs(u - (1 - v)) < 0.2, // 3 X
        (u, v) => Math.max(Math.abs(u - 0.5), Math.abs(v - 0.5)) > 0.2, // 4 Hollow Frame
        (u, v) => { // 5 Heart
            const nx = (u - 0.5) * 2.2; 
            const ny = -(v - 0.5) * 2.2 + 0.3; 
            return (Math.pow(nx*nx + ny*ny - 1, 3) - nx*nx * Math.pow(ny, 3)) <= 0;
        },
        (u, v) => v <= 1 - Math.abs(u - 0.5) * 2, // 6 Funnel
        (u, v) => Math.abs(u - 0.5) <= Math.abs(v - 0.5) + 0.05, // 7 Hourglass
        (u, v) => Math.abs(u - 0.5) + Math.abs(v - 0.5) * 0.5 <= 0.5 && Math.abs(v - 0.5) <= 0.4, // 8 Hexagon
        
        // A (more solid)
        (u, v) => {
            if (v < 0.3) return u > 0.2 && u < 0.8;
            if (v > 0.4 && v < 0.6) return u > 0.2 && u < 0.8;
            return u < 0.35 || u > 0.65;
        },
        // Z (thicker)
        (u, v) => {
            if (v < 0.25 || v > 0.75) return true;
            return Math.abs((1 - u) - v) < 0.25;
        },
        // H
        (u, v) => {
            if (u < 0.3 || u > 0.7) return true;
            return v > 0.35 && v < 0.65;
        },
        // C
        (u, v) => {
            if (v < 0.25 || v > 0.75) return true;
            return u < 0.35;
        },
        // N
        (u, v) => {
            if (u < 0.25 || u > 0.75) return true;
            return Math.abs(u - v) < 0.25;
        },
        // 1
        (u, v) => u > 0.35 && u < 0.65,
        // 2
        (u, v) => {
            if (v < 0.25 || v > 0.75) return true;
            if (v < 0.5) return u > 0.65;
            if (v >= 0.5) return u < 0.35;
            return true;
        },
        // 3
        (u, v) => {
            if (v < 0.25 || v > 0.75) return true;
            if (v > 0.4 && v < 0.6) return true;
            return u > 0.65;
        },
        // 8
        (u, v) => {
            if (v < 0.25 || v > 0.75) return true;
            if (v > 0.4 && v < 0.6) return true;
            return u < 0.35 || u > 0.65;
        },
        // T
        (u, v) => v < 0.25 || (u > 0.35 && u < 0.65),
        // L
        (u, v) => u < 0.3 || v > 0.75,
        // E
        (u, v) => {
            if (u < 0.3) return true;
            if (v < 0.25 || v > 0.75) return true;
            if (v > 0.4 && v < 0.6) return true;
            return false;
        }
    ];
    
    const pseudoRandom = (seed: number) => {
        let t = seed += 0x6D2B79F5;
        t = Math.imul(t ^ t >>> 15, t | 1);
        t ^= t + Math.imul(t ^ t >>> 7, t | 61);
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
    
    if (levelIndex <= 2) return patterns[0]; 
    
    // Funnel shape is a strong identity, select it 50% of the time
    if (pseudoRandom(levelIndex * 7331) < 0.5) {
        return patterns[6];
    }
    
    const patternIndex = Math.floor(pseudoRandom(levelIndex * 1337) * patterns.length);
    return patterns[patternIndex];
}

function getEscapeRayCells(shapes: Shape[], size: number): Point[] {
    const rayCells: Set<string> = new Set();
    for (const shape of shapes) {
        const dx = shape.dir === 'RIGHT' ? 1 : shape.dir === 'LEFT' ? -1 : 0;
        const dy = shape.dir === 'DOWN' ? 1 : shape.dir === 'UP' ? -1 : 0;
        
        // Snaking arrow uncoils, so only its head projects a blocking ray forward
        const head = shape.path[shape.path.length - 1];
        let k = 1;
        while (true) {
            const nx = head.x + k * dx;
            const ny = head.y + k * dy;
            if (nx < 0 || nx >= size || ny < 0 || ny >= size) break;
            if (!shape.path.some(sp => sp.x === nx && sp.y === ny)) {
                rayCells.add(`${nx},${ny}`);
            }
            k++;
        }
    }
    return Array.from(rayCells).map(s => {
        const [x, y] = s.split(',').map(Number);
        return { x, y };
    });
}

function checkPathClear(shape: Shape, grid: string[][], size: number): boolean {
    const dx = shape.dir === 'RIGHT' ? 1 : shape.dir === 'LEFT' ? -1 : 0;
    const dy = shape.dir === 'DOWN' ? 1 : shape.dir === 'UP' ? -1 : 0;
    
    // Snaking arrows follow their own path, so we only need to check if the path in front of the head is clear
    const head = shape.path[shape.path.length - 1];
    let k = 1;
    while (true) {
        const nx = head.x + k * dx;
        const ny = head.y + k * dy;
        if (nx < 0 || nx >= size || ny < 0 || ny >= size) break;
        const cellVal = grid[ny][nx];
        if (cellVal !== null && cellVal !== shape.id && cellVal !== 'OUT') {
            return false; // hits another shape
        }
        k++;
    }
    return true;
}

export function generateLevel(levelIndex: number, seed?: number): LevelData {
    const rng = new RNG(seed ?? (levelIndex * 12345));

    if (levelIndex === 1) {
        return {
            index: 1,
            size: 5,
            shapes: [
                { id: 'tutorial_1', path: [{ x: 2, y: 3 }, { x: 2, y: 2 }, { x: 2, y: 1 }, { x: 2, y: 0 }], dir: 'UP', color: '#201E1B' },
                { id: 'tutorial_2', path: [{ x: 1, y: 2 }, { x: 1, y: 1 }, { x: 0, y: 1 }], dir: 'LEFT', color: '#201E1B' },
                { id: 'tutorial_3', path: [{ x: 0, y: 4 }, { x: 0, y: 3 }, { x: 0, y: 2 }], dir: 'UP', color: '#201E1B' },
                { id: 'tutorial_4', path: [{ x: 3, y: 4 }, { x: 2, y: 4 }, { x: 1, y: 4 }], dir: 'LEFT', color: '#201E1B' },
                { id: 'tutorial_5', path: [{ x: 3, y: 0 }, { x: 3, y: 1 }, { x: 3, y: 2 }, { x: 3, y: 3 }], dir: 'DOWN', color: '#201E1B' }
            ],
            targetMoves: 5
        };
    }

    // Starting from Level 2, scale grid dimensions and arrow density for immediate challenge
    const size = Math.min(16, Math.max(6, Math.floor(4.6 + Math.pow(levelIndex, 0.52) * 1.35)));
    const maxTarget = Math.floor(size * size * 0.92);
    const numShapes = Math.floor(maxTarget * 3.5); 
    const maxLen = Math.min(6, Math.floor(2.6 + Math.pow(levelIndex, 0.38) * 1.2));
    const minLen = 2;
    
    const colors = ['#201E1B'];
    const shapes: Shape[] = [];
    const maskFn = getMaskForLevel(levelIndex);
    const grid: string[][] = Array(size).fill(null).map((_, y) => 
        Array(size).fill(null).map((_, x) => {
            const u = x / (size - 1 || 1);
            const v = y / (size - 1 || 1);
            return maskFn(u, v) ? null : 'OUT';
        })
    );
    
    let failures = 0;
    const maxFailures = 350;

    while (shapes.length < numShapes && failures < maxFailures) {
        let bestShape: Shape | null = null;
        let bestScore = -1;
        
        const rayCells = getEscapeRayCells(shapes, size).filter(p => grid[p.y][p.x] === null);
        const emptyCells = [];
        for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
                if (grid[y][x] === null) emptyCells.push({ x, y });
            }
        }
        
        if (emptyCells.length === 0) break;
        
        let currentMinLen = minLen;
        if (failures > 20) currentMinLen = Math.max(2, minLen - 1);
        if (failures > 50) currentMinLen = Math.max(2, minLen - 2);
        
        const attempts = 150 + failures * 6;
        
        for (let attempt = 0; attempt < attempts; attempt++) {
            let start;
            if (rayCells.length > 0 && rng.next() < (failures > 20 ? 0.3 : 0.8)) {
                start = rng.pick(rayCells);
            } else {
                start = rng.pick(emptyCells);
            }
            
            const path = [start];
            const len = Math.floor(rng.next() * (maxLen - currentMinLen + 1)) + currentMinLen;
            let current = start;
            for (let j = 1; j < len; j++) {
                const neighbors = [
                    { x: current.x, y: current.y - 1 },
                    { x: current.x, y: current.y + 1 },
                    { x: current.x - 1, y: current.y },
                    { x: current.x + 1, y: current.y }
                ].filter(n => {
                    if (n.x < 0 || n.x >= size || n.y < 0 || n.y >= size) return false;
                    if (grid[n.y][n.x] !== null) return false;
                    for (const p of path) {
                        if (p.x === current.x && p.y === current.y) continue;
                        if (Math.abs(p.x - n.x) + Math.abs(p.y - n.y) <= 1) return false;
                    }
                    return true;
                });
                
                if (neighbors.length === 0) break;
                current = rng.pick(neighbors);
                path.push(current);
            }
            
            if (path.length < currentMinLen && failures < 100) continue; 
            if (path.length <= 1) continue; 
            
            let dir: Direction;
            const last = path[path.length - 1];
            const prev = path[path.length - 2];
            if (last.x > prev.x) dir = 'RIGHT';
            else if (last.x < prev.x) dir = 'LEFT';
            else if (last.y > prev.y) dir = 'DOWN';
            else dir = 'UP';
            
            const hasTurn = path.some(p => p.x !== path[0].x) && path.some(p => p.y !== path[0].y);
            const rejectStraightProb = failures > 50 ? 0.2 : 0.7;
            if (!hasTurn && rng.next() < rejectStraightProb) continue; 
            
            const shapeId = `shape_${shapes.length}_${Math.floor(rng.next() * 1000000)}`;
            const candidate = { id: shapeId, path, dir, color: colors[shapes.length % colors.length] };
            
            if (checkPathClear(candidate, grid, size)) {
                let score = path.length;
                for (const p of path) {
                    if (rayCells.some(rc => rc.x === p.x && rc.y === p.y)) score += 2;
                }
                
                if (score > bestScore) {
                    bestScore = score;
                    bestShape = candidate;
                }
            }
        }
        
        if (bestShape) {
            shapes.push(bestShape);
            for (const p of bestShape.path) {
                grid[p.y][p.x] = bestShape.id;
            }
            failures = 0; 
        } else {
            failures++;
        }
    }
    
    shapes.reverse();
    return { index: levelIndex, baseLevelIndex: levelIndex, size, shapes, targetMoves: shapes.length };
}

export function generateDailyLevel(dateStr: string): LevelData {
    let seed = 0;
    for (let i = 0; i < dateStr.length; i++) {
        seed = Math.imul(31, seed) + dateStr.charCodeAt(i) | 0;
    }
    
    // A daily challenge uses the same generator, just seed is based on date conceptually.
    // We use a high level setting to ensure it's a hard puzzle (between 40 and 59).
    const baseLevel = 40 + (Math.abs(seed) % 20);
    const l = generateLevel(baseLevel, seed);
    l.index = 0; // 0 for daily
    l.baseLevelIndex = baseLevel;
    return l;
}

export function canShapeEscape(shape: Shape, shapes: Shape[], size: number, escapedShapeIds: Set<string>): boolean {
    const grid: string[][] = Array(size).fill(null).map(() => Array(size).fill(null));
    for (const s of shapes) {
        if (!escapedShapeIds.has(s.id)) {
            for (const p of s.path) {
                grid[p.y][p.x] = s.id;
            }
        }
    }
    return checkPathClear(shape, grid, size);
}
