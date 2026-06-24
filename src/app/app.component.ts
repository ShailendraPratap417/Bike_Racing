import { Component, ElementRef, HostListener, NgZone, ViewChild, signal, OnInit } from '@angular/core';
import { Road } from './game-engine/road';
import { Bike } from './game-engine/bike';
import { Obstacle, ObstacleType } from './game-engine/obstacle';
import { Particle } from './game-engine/particle';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css'
})
export class App implements OnInit {
  @ViewChild('gameCanvas', { static: false }) canvasRef!: ElementRef<HTMLCanvasElement>;
  
  // Game States (Angular Signals for reactive UI overlay updates)
  public gameState = signal<'MENU' | 'PLAYING' | 'PAUSED' | 'GAMEOVER' | 'WIN'>('MENU');
  public difficulty = signal<'EASY' | 'MEDIUM' | 'HARD'>('EASY');
  
  // HUD Signals
  public score = signal<number>(0);
  public distance = signal<number>(0);
  public targetDistance = signal<number>(1000);
  public lives = signal<number>(3);
  public speedKmh = signal<number>(0);
  public nitroLevel = signal<number>(50); // 0 to 100
  public shieldActive = signal<boolean>(false);
  public shieldRemainingFrames = signal<number>(0);

  // High Scores
  public highScores = signal<{ EASY: number; MEDIUM: number; HARD: number }>({
    EASY: 0,
    MEDIUM: 0,
    HARD: 0
  });

  // Game Engine Properties
  private ctx!: CanvasRenderingContext2D;
  private animationFrameId?: number;
  private keys: { [key: string]: boolean } = {};
  
  private road!: Road;
  private playerBike!: Bike;
  private obstacles: Obstacle[] = [];
  private npcBikes: Bike[] = [];
  private particles: Particle[] = [];
  
  // Timers and difficulty-based settings
  private spawnTimer = 0;
  private npcSpawnTimer = 0;
  private playerInvulnFrames = 0;
  private screenShakeTime = 0;
  private screenShakeIntensity = 0;
  
  // Audio context (synthesized retro sound effects!)
  private audioCtx?: AudioContext;

  constructor(private ngZone: NgZone) {}

  ngOnInit() {
    this.loadHighScores();
  }

  // Handle keyboard inputs
  @HostListener('window:keydown', ['$event'])
  handleKeyDown(event: KeyboardEvent) {
    // Prevent scrolling with arrows/space bar in browser
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyW', 'KeyS', 'KeyA', 'KeyD'].includes(event.code)) {
      event.preventDefault();
    }
    this.keys[event.code] = true;
    
    // Toggle pause with Escape or 'P' key
    if ((event.code === 'Escape' || event.code === 'KeyP') && this.gameState() === 'PLAYING') {
      this.pauseGame();
    } else if ((event.code === 'Escape' || event.code === 'KeyP') && this.gameState() === 'PAUSED') {
      this.resumeGame();
    }
  }

  @HostListener('window:keyup', ['$event'])
  handleKeyUp(event: KeyboardEvent) {
    this.keys[event.code] = false;
  }

  // Selection of difficulty
  setDifficulty(diff: 'EASY' | 'MEDIUM' | 'HARD') {
    this.difficulty.set(diff);
    this.initGameSettings();
  }

  initGameSettings() {
    const diff = this.difficulty();
    if (diff === 'EASY') {
      this.targetDistance.set(1000);
    } else if (diff === 'MEDIUM') {
      this.targetDistance.set(2000);
    } else {
      this.targetDistance.set(3000);
    }
  }

  // High score operations
  loadHighScores() {
    const easy = Number(localStorage.getItem('bike_racer_hs_easy') || 0);
    const medium = Number(localStorage.getItem('bike_racer_hs_medium') || 0);
    const hard = Number(localStorage.getItem('bike_racer_hs_hard') || 0);
    this.highScores.set({ EASY: easy, MEDIUM: medium, HARD: hard });
  }

  saveHighScore() {
    const diff = this.difficulty();
    const currentScore = this.score();
    const currentHS = this.highScores()[diff];

    if (currentScore > currentHS) {
      const updatedHS = { ...this.highScores() };
      updatedHS[diff] = currentScore;
      this.highScores.set(updatedHS);
      localStorage.setItem(`bike_racer_hs_${diff.toLowerCase()}`, String(currentScore));
      this.playSynthSound(440, 0.15, 'triangle'); // high score jingle start
      setTimeout(() => this.playSynthSound(880, 0.3, 'sine'), 150);
    }
  }

  // Start the game
  startGame() {
    this.initAudio();
    this.initGameSettings();
    this.gameState.set('PLAYING');
    
    this.score.set(0);
    this.distance.set(0);
    this.lives.set(3);
    this.nitroLevel.set(50);
    this.shieldActive.set(false);
    this.shieldRemainingFrames.set(0);
    
    this.obstacles = [];
    this.npcBikes = [];
    this.particles = [];
    this.spawnTimer = 0;
    this.npcSpawnTimer = 0;
    this.playerInvulnFrames = 0;
    this.screenShakeTime = 0;
    this.screenShakeIntensity = 0;

    // Reset controls
    this.keys = {};

    setTimeout(() => {
      this.setupCanvas();
      // Run the loop outside Angular zone to prevent change detection on every frame
      this.ngZone.runOutsideAngular(() => {
        if (this.animationFrameId) {
          cancelAnimationFrame(this.animationFrameId);
        }
        this.gameLoop();
      });
      this.playSynthSound(330, 0.1, 'square');
      setTimeout(() => this.playSynthSound(440, 0.1, 'square'), 100);
      setTimeout(() => this.playSynthSound(554, 0.2, 'square'), 200);
    }, 50);
  }

  setupCanvas() {
    const canvas = this.canvasRef.nativeElement;
    canvas.width = 450;
    canvas.height = 650;
    this.ctx = canvas.getContext('2d')!;

    // Create game engine objects
    const diff = this.difficulty();
    const lanes = diff === 'EASY' ? 3 : 4;
    this.road = new Road(canvas.width, canvas.height, lanes);
    
    // Player starts in the center lane at the bottom
    const startX = this.road.getLaneX(Math.floor(lanes / 2)) - 12;
    const startY = canvas.height - 110;
    
    let maxSpeed = 5;
    if (diff === 'MEDIUM') maxSpeed = 7.5;
    if (diff === 'HARD') maxSpeed = 10;

    // Player bike has cyan theme
    this.playerBike = new Bike(startX, startY, maxSpeed, '#22d3ee', true, 'Player');
  }

  pauseGame() {
    if (this.gameState() === 'PLAYING') {
      this.gameState.set('PAUSED');
      this.playSynthSound(220, 0.2, 'sawtooth');
    }
  }

  resumeGame() {
    if (this.gameState() === 'PAUSED') {
      this.gameState.set('PLAYING');
      this.playSynthSound(440, 0.1, 'square');
      this.ngZone.runOutsideAngular(() => {
        this.gameLoop();
      });
    }
  }

  goToMenu() {
    this.gameState.set('MENU');
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
    }
  }

  // Core Game Loop
  gameLoop = () => {
    if (this.gameState() !== 'PLAYING') return;

    this.update();
    this.draw();

    this.animationFrameId = requestAnimationFrame(this.gameLoop);
  };

  // State Updates
  update() {
    // 1. Invulnerability update
    if (this.playerInvulnFrames > 0) {
      this.playerInvulnFrames--;
    }

    // 2. Shield time update
    if (this.shieldRemainingFrames() > 0) {
      this.shieldRemainingFrames.update(v => v - 1);
      if (this.shieldRemainingFrames() <= 0) {
        this.shieldActive.set(false);
      }
    }

    // 3. Screen shake update
    if (this.screenShakeTime > 0) {
      this.screenShakeTime--;
    }

    // 4. Nitro logic
    let speedMultiplier = 1.0;
    const isWPressed = this.keys['ArrowUp'] || this.keys['KeyW'] || this.keys['w'];
    const isSpacePressed = this.keys['Space'];
    
    if (isSpacePressed && this.nitroLevel() > 0 && isWPressed && this.playerBike.slipTimer === 0) {
      speedMultiplier = 1.4; // 40% speed boost
      this.nitroLevel.update(n => Math.max(0, n - 0.6));
      this.shieldActive.set(true); // Nitro gives temporary partial shield shield/glow
      // Nitro particles
      this.particles.push(new Particle(
        this.playerBike.x + this.playerBike.width / 2 + (Math.random() * 6 - 3),
        this.playerBike.y + this.playerBike.height - 2,
        Math.random() * 2 - 1,
        2 + Math.random() * 2,
        '#10b981', // Neon emerald green
        3 + Math.random() * 3,
        15,
        'nitro'
      ));
      if (Math.random() < 0.15) {
        this.playSynthSound(100 + Math.random() * 50, 0.05, 'sawtooth');
      }
    } else {
      // Revert temporary shield if nitro runs out or space is released
      if (this.shieldRemainingFrames() <= 0) {
        this.shieldActive.set(false);
      }
      // Slowly recharge nitro when not in use
      if (this.nitroLevel() < 100) {
        this.nitroLevel.update(n => Math.min(100, n + 0.08));
      }
    }

    // 5. Update Player Bike
    const currentMaxSpeed = this.playerBike.maxSpeed * speedMultiplier;
    // Temp override maxSpeed for the bike
    const origMaxSpeed = this.playerBike.maxSpeed;
    this.playerBike.maxSpeed = currentMaxSpeed;
    this.playerBike.update(this.keys, this.road, this.playerBike.speed);
    this.playerBike.maxSpeed = origMaxSpeed;

    // Update speed UI signal
    this.speedKmh.set(Math.floor(this.playerBike.speed * 20)); // Conversion to feel like km/h

    // 6. Update Road
    this.road.update(this.playerBike.speed);

    // 7. Progress Distance & Score
    if (this.playerBike.speed > 0) {
      this.distance.update(d => {
        const nextDist = d + (this.playerBike.speed * 0.02);
        // Win condition check
        if (nextDist >= this.targetDistance()) {
          this.ngZone.run(() => {
            this.gameState.set('WIN');
            this.saveHighScore();
            this.playWinTune();
          });
        }
        return Number(nextDist.toFixed(1));
      });
      // Score increases passively as you drive
      this.score.update(s => s + Math.floor(this.playerBike.speed * 0.1));
    }

    // 8. Generate exhaust particles for player
    if (this.playerBike.speed > 0.5 && Math.random() < 0.3) {
      this.particles.push(new Particle(
        this.playerBike.x + this.playerBike.width / 2 + (Math.random() * 4 - 2),
        this.playerBike.y + this.playerBike.height - 2,
        Math.random() * 1 - 0.5,
        1 + Math.random() * 2,
        'rgba(156, 163, 175, 0.4)', // gray smoke
        2,
        25,
        'smoke'
      ));
    }

    // 9. Spawning Logic (Obstacles)
    const diff = this.difficulty();
    let spawnRate = 100; // easy
    if (diff === 'MEDIUM') spawnRate = 70;
    if (diff === 'HARD') spawnRate = 45;

    this.spawnTimer++;
    if (this.spawnTimer >= spawnRate) {
      this.spawnTimer = 0;
      this.spawnObstacle();
    }

    // Spawning NPCs
    let npcSpawnRate = 180;
    if (diff === 'MEDIUM') npcSpawnRate = 140;
    if (diff === 'HARD') npcSpawnRate = 100;

    this.npcSpawnTimer++;
    if (this.npcSpawnTimer >= npcSpawnRate) {
      this.npcSpawnTimer = 0;
      this.spawnNPCBike();
    }

    // 10. Update & Check Collisions: Obstacles
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const obs = this.obstacles[i];
      obs.update(this.playerBike.speed);

      // Collision detection with player
      if (!obs.collected && this.checkCollision(this.playerBike, obs)) {
        this.handleObstacleCollision(obs);
      }

      // Remove off-screen obstacles
      if (obs.y > this.road.height + 50) {
        this.obstacles.splice(i, 1);
      }
    }

    // 11. Update & Check Collisions: NPCs
    for (let i = this.npcBikes.length - 1; i >= 0; i--) {
      const npc = this.npcBikes[i];
      // Keep NPCs updated. Let them travel at constant speeds.
      npc.update({}, this.road, this.playerBike.speed);

      // Collision detection with player
      if (this.checkCollision(this.playerBike, npc)) {
        this.handleNPCCollision(npc, i);
      } else if (npc.y > this.road.height + 80 || npc.y < -300) {
        // Remove if too far behind or way ahead
        this.npcBikes.splice(i, 1);
      }
    }

    // 12. Update Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.update(this.playerBike.speed);
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }
  }

  // Draw Everything
  draw() {
    this.ctx.save();

    // Handle screen shake effect (on crash)
    if (this.screenShakeTime > 0) {
      const dx = (Math.random() - 0.5) * this.screenShakeIntensity;
      const dy = (Math.random() - 0.5) * this.screenShakeIntensity;
      this.ctx.translate(dx, dy);
    }

    // 1. Draw Road
    this.road.draw(this.ctx);

    // 2. Draw Obstacles
    for (const obs of this.obstacles) {
      obs.draw(this.ctx);
    }

    // 3. Draw NPCs
    for (const npc of this.npcBikes) {
      // NPCs don't have active player shields, pass false
      npc.draw(this.ctx, false);
    }

    // 4. Draw Particles
    for (const p of this.particles) {
      p.draw(this.ctx);
    }

    // 5. Draw Player Bike (Flash when invulnerable)
    const flashInterval = 6;
    if (this.playerInvulnFrames === 0 || Math.floor(this.playerInvulnFrames / flashInterval) % 2 === 0) {
      this.playerBike.draw(this.ctx, this.shieldActive());
    }

    this.ctx.restore();
  }

  // Spawn Helpers
  spawnObstacle() {
    const lanes = this.road.lanes;
    const lane = Math.floor(Math.random() * lanes);
    const x = this.road.getLaneX(lane);
    
    // Choose obstacle type randomly based on weights
    const roll = Math.random();
    let type: ObstacleType = 'coin';

    if (roll < 0.50) {
      type = 'coin'; // 50% chance coin
    } else if (roll < 0.72) {
      type = 'oil'; // 22% chance oil spill
    } else if (roll < 0.90) {
      type = 'barrier'; // 18% chance barrier
    } else if (roll < 0.96) {
      type = 'nitro'; // 6% chance nitro refill
    } else {
      type = 'shield'; // 4% chance shield
    }

    // Adjust coords to center the obstacle in the lane
    let finalX = x;
    if (type === 'coin') finalX = x - 9;
    else if (type === 'oil') finalX = x - 18;
    else if (type === 'barrier') finalX = x - 22;
    else if (type === 'nitro') finalX = x - 10;
    else if (type === 'shield') finalX = x - 11;

    // Spawn off-screen at top
    this.obstacles.push(new Obstacle(finalX, -50, type, lane));
  }

  spawnNPCBike() {
    const lanes = this.road.lanes;
    
    // Find a lane not fully occupied nearby to avoid instant overlaps
    const lane = Math.floor(Math.random() * lanes);
    const x = this.road.getLaneX(lane) - 12; // center bike

    // Check if there is an obstacle right at the top of this lane
    const isOccupied = this.obstacles.some(o => o.lane === lane && o.y < 100) || 
                       this.npcBikes.some(n => Math.abs(n.x - x) < 30 && n.y < 100);
    if (isOccupied) return;

    // NPC Speed: slow or fast relative to player base speed
    const diff = this.difficulty();
    let minNpcSpeed = 2;
    let maxNpcSpeed = 4.5;
    if (diff === 'MEDIUM') {
      minNpcSpeed = 3;
      maxNpcSpeed = 6.5;
    } else if (diff === 'HARD') {
      minNpcSpeed = 4;
      maxNpcSpeed = 9;
    }

    const npcSpeed = minNpcSpeed + Math.random() * (maxNpcSpeed - minNpcSpeed);
    
    // Cyberpunk themed neon colors for NPCs
    const colors = [
      '#ec4899', // Hot Pink
      '#e11d48', // Neon Rose
      '#f59e0b', // Amber/Orange
      '#10b981', // Emerald Green
      '#a855f7'  // Neon Violet
    ];
    const color = colors[Math.floor(Math.random() * colors.length)];

    // Spawn at the top, slightly higher up to fade in
    this.npcBikes.push(new Bike(x, -100, npcSpeed, color, false, 'Opponent'));
    // Set the NPC speed
    this.npcBikes[this.npcBikes.length - 1].speed = npcSpeed;
  }

  // Bounding Box Collision
  checkCollision(rect1: { x: number; y: number; width: number; height: number }, rect2: { x: number; y: number; width: number; height: number }): boolean {
    return (
      rect1.x < rect2.x + rect2.width &&
      rect1.x + rect1.width > rect2.x &&
      rect1.y < rect2.y + rect2.height &&
      rect1.y + rect1.height > rect2.y
    );
  }

  // Collisions Handlers
  handleObstacleCollision(obs: Obstacle) {
    obs.collected = true;

    if (obs.type === 'coin') {
      this.score.update(s => s + 100);
      this.playSynthSound(659, 0.08, 'sine'); // high coin ding
      setTimeout(() => this.playSynthSound(987, 0.12, 'sine'), 60);

      // Create glowing coin particles
      for (let i = 0; i < 5; i++) {
        this.particles.push(new Particle(
          obs.x + obs.width / 2,
          obs.y + obs.height / 2,
          (Math.random() - 0.5) * 4,
          (Math.random() - 0.5) * 4 - 1,
          '#facc15',
          3,
          20,
          'star'
        ));
      }
    } else if (obs.type === 'oil') {
      if (this.playerBike.slipTimer === 0) {
        this.playerBike.triggerSlip(50); // slip for 50 frames
        this.playSynthSound(150, 0.35, 'sawtooth'); // screech
        
        // Spawn skid particles
        for (let i = 0; i < 8; i++) {
          this.particles.push(new Particle(
            this.playerBike.x + this.playerBike.width / 2,
            this.playerBike.y + this.playerBike.height - 5,
            (Math.random() - 0.5) * 3,
            (Math.random() - 0.5) * 2 + 1,
            'rgba(30, 41, 59, 0.6)',
            4,
            35,
            'smoke'
          ));
        }
      }
    } else if (obs.type === 'nitro') {
      this.nitroLevel.set(100);
      this.playSynthSound(523, 0.1, 'sawtooth');
      setTimeout(() => this.playSynthSound(784, 0.2, 'sawtooth'), 80);
      
      // Spawn green glow particles
      for (let i = 0; i < 10; i++) {
        this.particles.push(new Particle(
          obs.x + obs.width / 2,
          obs.y + obs.height / 2,
          (Math.random() - 0.5) * 5,
          (Math.random() - 0.5) * 5,
          '#4ade80',
          3,
          25,
          'nitro'
        ));
      }
    } else if (obs.type === 'shield') {
      this.shieldActive.set(true);
      this.shieldRemainingFrames.set(360); // 6 seconds at 60 FPS
      this.playSynthSound(440, 0.1, 'sine');
      setTimeout(() => this.playSynthSound(880, 0.2, 'sine'), 80);

      // Spawn cyan shield particles
      for (let i = 0; i < 8; i++) {
        this.particles.push(new Particle(
          obs.x + obs.width / 2,
          obs.y + obs.height / 2,
          (Math.random() - 0.5) * 4,
          (Math.random() - 0.5) * 4,
          '#22d3ee',
          2,
          30,
          'star'
        ));
      }
    } else if (obs.type === 'barrier') {
      // Barrier collision
      if (this.shieldActive()) {
        // Absorb collision
        this.shieldActive.set(false);
        this.shieldRemainingFrames.set(0);
        this.playSynthSound(300, 0.2, 'triangle');
        
        // Spawn sparks
        this.triggerCrashParticles(obs.x + obs.width / 2, obs.y + obs.height / 2, '#22d3ee');
      } else {
        // Take damage
        this.triggerCrash();
      }
    }
  }

  handleNPCCollision(npc: Bike, index: number) {
    if (this.playerInvulnFrames > 0) return;

    if (this.shieldActive()) {
      // Shield absorbs collision, NPC is blown away/destroyed
      this.shieldActive.set(false);
      this.shieldRemainingFrames.set(0);
      this.npcBikes.splice(index, 1);
      
      this.playSynthSound(250, 0.35, 'sawtooth');
      this.triggerCrashParticles(npc.x + npc.width / 2, npc.y + npc.height / 2, '#22d3ee');
      
      // Award minor points for "shield takedown"
      this.score.update(s => s + 200);
      this.screenShake(10, 15);
    } else {
      // Take damage
      this.triggerCrash();
      // Remove NPC bike that hit us
      this.npcBikes.splice(index, 1);
    }
  }

  triggerCrash() {
    if (this.playerInvulnFrames > 0) return;

    this.lives.update(l => {
      const nextLives = l - 1;
      if (nextLives <= 0) {
        this.ngZone.run(() => {
          this.gameState.set('GAMEOVER');
          this.saveHighScore();
          this.playGameOverTune();
        });
      }
      return nextLives;
    });

    // Crash SFX
    this.playCrashSound();

    // Visual impact effects
    this.screenShake(20, 25);
    this.playerInvulnFrames = 90; // 1.5s invulnerability flash
    this.playerBike.speed = 0; // stop player
    this.playerBike.targetX = this.playerBike.x; // lock steering target

    // Spawn dramatic explosion sparks
    this.triggerCrashParticles(
      this.playerBike.x + this.playerBike.width / 2,
      this.playerBike.y + this.playerBike.height / 4,
      '#ef4444' // red sparks
    );
    this.triggerCrashParticles(
      this.playerBike.x + this.playerBike.width / 2,
      this.playerBike.y + this.playerBike.height / 4,
      '#f59e0b' // yellow/orange sparks
    );
  }

  triggerCrashParticles(x: number, y: number, color: string) {
    for (let i = 0; i < 20; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 2 + Math.random() * 7;
      this.particles.push(new Particle(
        x,
        y,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed - 1,
        color,
        2 + Math.random() * 3,
        40 + Math.floor(Math.random() * 20),
        'spark'
      ));
    }
  }

  screenShake(duration: number, intensity: number) {
    this.screenShakeTime = duration;
    this.screenShakeIntensity = intensity;
  }

  // --- Sound Synthesis Engine ---
  initAudio() {
    if (!this.audioCtx) {
      // Create Web Audio Context (lazy load on user gesture)
      const AudioCtxClass = window.AudioContext || (window as any).webkitAudioContext;
      this.audioCtx = new AudioCtxClass();
    }
    if (this.audioCtx.state === 'suspended') {
      this.audioCtx.resume();
    }
  }

  playSynthSound(frequency: number, duration: number, type: OscillatorType = 'sine') {
    if (!this.audioCtx) return;
    try {
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(frequency, this.audioCtx.currentTime);

      gain.gain.setValueAtTime(0.12, this.audioCtx.currentTime);
      // Exponential decay
      gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + duration);

      osc.connect(gain);
      gain.connect(this.audioCtx.destination);

      osc.start();
      osc.stop(this.audioCtx.currentTime + duration);
    } catch (e) {
      // Ignore audio synthesis errors on blockages
    }
  }

  playCrashSound() {
    if (!this.audioCtx) return;
    try {
      const bufferSize = this.audioCtx.sampleRate * 0.4;
      const buffer = this.audioCtx.createBuffer(1, bufferSize, this.audioCtx.sampleRate);
      const data = buffer.getChannelData(0);

      // Create white noise for explosion sound
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const noiseNode = this.audioCtx.createBufferSource();
      noiseNode.buffer = buffer;

      // Low pass filter to make the crash sound beefy
      const filter = this.audioCtx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(400, this.audioCtx.currentTime);
      filter.frequency.exponentialRampToValueAtTime(10, this.audioCtx.currentTime + 0.4);

      const gain = this.audioCtx.createGain();
      gain.gain.setValueAtTime(0.3, this.audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, this.audioCtx.currentTime + 0.4);

      noiseNode.connect(filter);
      filter.connect(gain);
      gain.connect(this.audioCtx.destination);

      noiseNode.start();
    } catch (e) {
      // Fallback simple beep if noise fails
      this.playSynthSound(100, 0.4, 'sawtooth');
    }
  }

  playWinTune() {
    const notes = [261.63, 329.63, 392.00, 523.25]; // C E G C
    notes.forEach((freq, idx) => {
      setTimeout(() => {
        this.playSynthSound(freq, 0.15, 'sine');
      }, idx * 120);
    });
    setTimeout(() => {
      this.playSynthSound(659.25, 0.4, 'sine'); // High E
    }, 480);
  }

  playGameOverTune() {
    const notes = [220.00, 196.00, 174.61, 146.83]; // A G F D (minor feel)
    notes.forEach((freq, idx) => {
      setTimeout(() => {
        this.playSynthSound(freq, 0.25, 'sawtooth');
      }, idx * 200);
    });
  }
}
