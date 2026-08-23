class AudioSystem {
    ctx: AudioContext | null = null;
    enabled = true;
    musicEnabled = false;
    musicTimer: any = null;
    musicNodes: {osc: OscillatorNode, gain: GainNode}[] = [];
    
    // C major pentatonic scale for pleasant ambient sounds
    notes = [261.63, 293.66, 329.63, 392.00, 440.00, 523.25];

    init() {
        if (!this.ctx) {
            const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
            if (AudioContextClass) {
                this.ctx = new AudioContextClass();
            }
        }
    }

    setEnabled(enabled: boolean) {
        this.enabled = enabled;
    }

    setMusicEnabled(enabled: boolean) {
        this.musicEnabled = enabled;
        if (enabled) {
            this.startMusic();
        } else {
            this.stopMusic();
        }
    }

    startMusic() {
        if (this.musicTimer) return;
        if (!this.ctx) this.init();
        
        const playNextNote = () => {
            if (!this.musicEnabled || !this.ctx) {
                this.stopMusic();
                return;
            }
            if (this.ctx.state === 'suspended') this.ctx.resume();

            const freq = this.notes[Math.floor(Math.random() * this.notes.length)];
            
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
            
            // Soft envelope: attack -> sustain -> release
            gain.gain.setValueAtTime(0, this.ctx.currentTime);
            gain.gain.linearRampToValueAtTime(0.08, this.ctx.currentTime + 1.5);
            gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 4.5);
            
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            
            osc.start();
            osc.stop(this.ctx.currentTime + 5);
            
            this.musicNodes.push({ osc, gain });
            if (this.musicNodes.length > 8) {
                this.musicNodes.shift();
            }
            
            // Wait 1.5s to 3s before next note
            const nextTime = Math.random() * 1500 + 1500;
            this.musicTimer = setTimeout(playNextNote, nextTime);
        };
        
        playNextNote();
    }

    stopMusic() {
        if (this.musicTimer) {
            clearTimeout(this.musicTimer);
            this.musicTimer = null;
        }
    }

    suspend() {
        if (this.ctx && this.ctx.state === 'running') {
            this.ctx.suspend();
        }
    }

    resume() {
        if (this.ctx && this.ctx.state === 'suspended' && (this.enabled || this.musicEnabled)) {
            this.ctx.resume();
        }
    }

    playTone(freq: number, type: OscillatorType, duration: number, vol = 0.3) {
        if (!this.enabled || !this.ctx) return;
        if (this.ctx.state === 'suspended') this.ctx.resume();
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
        
        gain.gain.setValueAtTime(vol, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + duration);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        
        osc.start();
        osc.stop(this.ctx.currentTime + duration);
    }

    playTap() {
        this.playTone(600, 'sine', 0.1, 0.3);
    }

    playMove() {
        if (!this.enabled || !this.ctx) return;
        if (this.ctx.state === 'suspended') this.ctx.resume();
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.frequency.setValueAtTime(400, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(800, this.ctx.currentTime + 0.15);
        gain.gain.setValueAtTime(0.3, this.ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.15);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.15);
    }

    playBlocked() {
        this.playTone(150, 'square', 0.15, 0.3);
    }

    playWin() {
        setTimeout(() => this.playTone(400, 'sine', 0.2, 0.3), 0);
        setTimeout(() => this.playTone(500, 'sine', 0.2, 0.3), 100);
        setTimeout(() => this.playTone(600, 'sine', 0.4, 0.3), 200);
    }
}

export const audio = new AudioSystem();

if (typeof document !== 'undefined') {
    document.addEventListener("touchend", () => {
        if (audio.ctx && audio.ctx.state === "suspended") {
            audio.ctx.resume();
        }
    });
}
