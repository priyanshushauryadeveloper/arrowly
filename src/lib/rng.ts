export class RNG {
    seed: number;
    constructor(seed: number) { this.seed = seed; }
    next() {
        this.seed = (this.seed * 9301 + 49297) % 233280;
        return this.seed / 233280;
    }
    nextInt(max: number) { return Math.floor(this.next() * max); }
    pick<T>(arr: T[]): T { return arr[this.nextInt(arr.length)]; }
}
