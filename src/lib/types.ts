export interface Point {
    x: number;
    y: number;
}

export type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

export interface Shape {
    id: string;
    path: Point[];
    dir: Direction;
    color: string;
}

export interface LevelData {
    index: number;
    baseLevelIndex?: number;
    size: number;
    shapes: Shape[];
    targetMoves: number;
}

export interface SaveData {
    maxUnlockedLevel: number;
    stars: Record<number, number>;
    bestMoves: Record<number, number>;
    totalScore: number;
    settings: {
        sound: boolean;
        music: boolean;
        haptic: boolean;
        showGrid: boolean;
        language: string;
    };
    hints: number;
    daily: {
        lastDate: string;
        completed: boolean;
        streak: number;
        bestMoves: number;
    };
}
