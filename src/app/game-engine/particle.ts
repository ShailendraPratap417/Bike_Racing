export class Particle {
  public life: number;
  
  constructor(
    public x: number,
    public y: number,
    public vx: number,
    public vy: number,
    public color: string,
    public size: number,
    public maxLife: number,
    public type: 'spark' | 'smoke' | 'star' | 'nitro' = 'smoke'
  ) {
    this.life = maxLife;
  }

  update(playerSpeed: number) {
    // Apply speed changes
    this.x += this.vx;
    
    // Smoke drifts up/down relative to player speed, sparks fly out
    if (this.type === 'smoke') {
      this.y += this.vy + playerSpeed * 0.2;
      // Smoke grows over time
      this.size += 0.15;
    } else {
      this.y += this.vy + playerSpeed;
    }

    // Friction
    this.vx *= 0.96;
    this.vy *= 0.96;

    // Fade out life
    this.life--;
  }

  draw(ctx: CanvasRenderingContext2D) {
    if (this.life <= 0) return;

    ctx.save();
    const alpha = this.life / this.maxLife;
    ctx.globalAlpha = alpha;

    ctx.beginPath();
    if (this.type === 'spark') {
      // Draw lines for sparks
      ctx.strokeStyle = this.color;
      ctx.lineWidth = this.size;
      ctx.shadowBlur = 8;
      ctx.shadowColor = this.color;
      ctx.moveTo(this.x, this.y);
      ctx.lineTo(this.x - this.vx * 2, this.y - this.vy * 2);
      ctx.stroke();
    } else if (this.type === 'star') {
      // Draw cross/star for coin gleam
      ctx.strokeStyle = this.color;
      ctx.lineWidth = 1.5;
      ctx.shadowBlur = 8;
      ctx.shadowColor = this.color;
      ctx.moveTo(this.x - this.size, this.y);
      ctx.lineTo(this.x + this.size, this.y);
      ctx.moveTo(this.x, this.y - this.size);
      ctx.lineTo(this.x, this.y + this.size);
      ctx.stroke();
    } else {
      // Draw circles for smoke / exhaust
      ctx.fillStyle = this.color;
      if (this.type === 'nitro') {
        ctx.shadowBlur = 10;
        ctx.shadowColor = this.color;
      }
      ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}
