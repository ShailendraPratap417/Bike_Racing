import { Road } from './road';

export class Bike {
  public x: number;
  public y: number;
  public width = 24;
  public height = 50;
  public speed = 0;
  public targetX: number;
  public angle = 0; // Steering tilt angle
  public slipTimer = 0; // If > 0, player is slipping out of control
  public slipDirection = 0; // Spin angle during slip

  constructor(
    x: number,
    y: number,
    public maxSpeed: number,
    public color: string,
    public isPlayer: boolean = false,
    public name: string = 'Racer'
  ) {
    this.x = x;
    this.y = y;
    this.targetX = x;
  }

  update(keys: { [key: string]: boolean }, road: Road, playerSpeed: number) {
    if (this.isPlayer) {
      // 1. Slip control
      if (this.slipTimer > 0) {
        this.slipTimer--;
        this.slipDirection += 0.2; // spin
        // Move randomly during slip
        this.x += Math.sin(this.slipDirection) * 4;
        // decelerate
        this.speed = Math.max(2, this.speed - 0.5);
        // keep within road boundaries
        this.x = Math.max(15, Math.min(road.width - 15 - this.width, this.x));
        this.targetX = this.x;
        return;
      }

      this.slipDirection = 0;

      // 2. Lateral movement (steering)
      const steerSpeed = 6;
      let steering = 0;
      if (keys['ArrowLeft'] || keys['KeyA'] || keys['a']) {
        this.targetX -= steerSpeed;
        steering = -1;
      }
      if (keys['ArrowRight'] || keys['KeyD'] || keys['d']) {
        this.targetX += steerSpeed;
        steering = 1;
      }

      // Constrain player within the road borders (e.g., 10px cushion from left/right edges)
      const minX = 12;
      const maxX = road.width - this.width - 12;
      this.targetX = Math.max(minX, Math.min(maxX, this.targetX));

      // Interpolate x position towards targetX for smooth steering
      const lerpFactor = 0.25;
      this.x += (this.targetX - this.x) * lerpFactor;

      // Calculate tilt angle based on steering intensity
      const targetAngle = steering * 0.15; // Max 0.15 radians (~9 degrees) tilt
      this.angle += (targetAngle - this.angle) * 0.2;

      // 3. Longitudinal movement (acceleration/braking)
      const accel = 0.15;
      const decel = 0.1;
      const brake = 0.3;

      if (keys['ArrowUp'] || keys['KeyW'] || keys['w']) {
        // Accelerate
        this.speed = Math.min(this.maxSpeed, this.speed + accel);
      } else if (keys['ArrowDown'] || keys['KeyS'] || keys['s']) {
        // Brake
        this.speed = Math.max(0, this.speed - brake);
      } else {
        // Natural friction/deceleration
        if (this.speed > 0) {
          this.speed = Math.max(0, this.speed - decel);
        }
      }
    } else {
      // NPC bike behavior
      // Moves downwards relative to the player's speed
      const relativeSpeed = this.speed - playerSpeed;
      this.y += relativeSpeed;

      // Slight natural sway to feel alive
      this.x += Math.sin(this.y * 0.02) * 0.2;
    }
  }

  triggerSlip(frames: number) {
    this.slipTimer = frames;
  }

  draw(ctx: CanvasRenderingContext2D, shieldActive: boolean = false) {
    ctx.save();
    ctx.translate(this.x + this.width / 2, this.y + this.height / 2);
    ctx.rotate(this.angle + (this.slipTimer > 0 ? this.slipDirection : 0));

    const halfW = this.width / 2;
    const halfH = this.height / 2;

    // --- Headlight Beam (drawn behind/under the bike) ---
    if (!this.isPlayer || this.speed > 0) {
      const gradient = ctx.createLinearGradient(0, -halfH, 0, -halfH - 120);
      gradient.addColorStop(0, 'rgba(255, 255, 200, 0.4)');
      gradient.addColorStop(1, 'rgba(255, 255, 200, 0.0)');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.moveTo(-6, -halfH);
      ctx.lineTo(6, -halfH);
      ctx.lineTo(35, -halfH - 120);
      ctx.lineTo(-35, -halfH - 120);
      ctx.closePath();
      ctx.fill();
    }

    // --- Shadow ---
    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.fillRect(-halfW + 3, -halfH + 5, this.width, this.height);

    // --- Rear Wheel ---
    ctx.fillStyle = '#090d16';
    // Back tire
    ctx.fillRect(-4, halfH - 12, 8, 14);
    // Tire neon rim
    ctx.strokeStyle = this.color;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-4, halfH - 12, 8, 14);

    // --- Front Wheel ---
    ctx.fillStyle = '#090d16';
    // Front tire
    ctx.fillRect(-3, -halfH - 2, 6, 12);
    // Tire neon rim
    ctx.strokeRect(-3, -halfH - 2, 6, 12);

    // --- Frame & Body ---
    ctx.fillStyle = '#2d3748'; // dark metallic metal
    ctx.fillRect(-5, -halfH + 10, 10, 26);

    // Gas tank / Core covers (Neon themed)
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.moveTo(-6, -halfH + 15);
    ctx.lineTo(6, -halfH + 15);
    ctx.lineTo(8, -halfH + 28);
    ctx.lineTo(-8, -halfH + 28);
    ctx.closePath();
    ctx.fill();

    // Exhaust pipes (sides)
    ctx.fillStyle = '#718096';
    ctx.fillRect(-7, halfH - 20, 2, 10);
    ctx.fillRect(5, halfH - 20, 2, 10);

    // --- Rider ---
    // Rider leather jacket
    ctx.fillStyle = '#1a202c';
    ctx.beginPath();
    ctx.ellipse(0, 4, 8, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rider Helmet (glowing visor)
    ctx.fillStyle = '#2d3748';
    ctx.beginPath();
    ctx.arc(0, -6, 6, 0, Math.PI * 2);
    ctx.fill();

    // Visor color (yellow for player, orange/red for NPCs)
    ctx.fillStyle = this.isPlayer ? '#22d3ee' : '#f97316';
    ctx.fillRect(-4, -9, 8, 2);

    // Handlebars
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-11, -halfH + 12);
    ctx.lineTo(11, -halfH + 12);
    ctx.stroke();

    // Hands/sleeves leaning forward
    ctx.strokeStyle = '#1a202c';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-10, -halfH + 12);
    ctx.lineTo(-6, -2);
    ctx.moveTo(10, -halfH + 12);
    ctx.lineTo(6, -2);
    ctx.stroke();

    // --- Tail Lights ---
    ctx.fillStyle = this.speed === 0 ? 'rgba(220, 38, 38, 0.4)' : '#ef4444'; // Red tail light
    ctx.fillRect(-3, halfH - 2, 6, 2);

    // Tail light glow on braking
    if (this.isPlayer && ctx.canvas) {
      // If player is braking, draw a strong red brake glow
      const braking = ctx.canvas.ownerDocument?.defaultView ? false : false; // we check keys directly in main loop
    }

    ctx.restore();

    // --- Shield Overlay ---
    if (shieldActive && this.isPlayer) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(this.x + this.width / 2, this.y + this.height / 2, this.height * 0.7, 0, Math.PI * 2);
      
      const shieldGrad = ctx.createRadialGradient(
        this.x + this.width / 2, this.y + this.height / 2, this.height * 0.5,
        this.x + this.width / 2, this.y + this.height / 2, this.height * 0.7
      );
      shieldGrad.addColorStop(0, 'rgba(34, 211, 238, 0.0)');
      shieldGrad.addColorStop(0.8, 'rgba(34, 211, 238, 0.2)');
      shieldGrad.addColorStop(1, 'rgba(34, 211, 238, 0.6)');
      
      ctx.fillStyle = shieldGrad;
      ctx.fill();
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
  }
}
