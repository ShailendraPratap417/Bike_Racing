export type ObstacleType = 'oil' | 'barrier' | 'coin' | 'nitro' | 'shield';

export class Obstacle {
  public x: number;
  public y: number;
  public width: number;
  public height: number;
  public collected = false;
  private animTimer = 0;

  constructor(
    x: number,
    y: number,
    public type: ObstacleType,
    public lane: number
  ) {
    this.x = x;
    this.y = y;

    // Set bounding boxes depending on type
    switch (type) {
      case 'coin':
        this.width = 18;
        this.height = 18;
        break;
      case 'oil':
        this.width = 36;
        this.height = 24;
        break;
      case 'barrier':
        this.width = 44;
        this.height = 20;
        break;
      case 'nitro':
        this.width = 20;
        this.height = 22;
        break;
      case 'shield':
        this.width = 22;
        this.height = 22;
        break;
    }
    // Randomize initial animation offset so they don't sync up perfectly
    this.animTimer = Math.floor(Math.random() * 100);
  }

  update(playerSpeed: number) {
    // Moves downwards relative to player speed
    this.y += playerSpeed;
    this.animTimer++;
  }

  draw(ctx: CanvasRenderingContext2D) {
    if (this.collected) return;

    ctx.save();
    // Center of obstacle
    const cx = this.x + this.width / 2;
    const cy = this.y + this.height / 2;

    switch (this.type) {
      case 'coin': {
        // Spinning Coin (elliptical drawing based on sin)
        const scaleX = Math.abs(Math.sin(this.animTimer * 0.08));
        ctx.translate(cx, cy);
        ctx.scale(scaleX, 1);

        // Neon Yellow/Gold glow
        ctx.fillStyle = '#eab308'; // yellow-500
        ctx.strokeStyle = '#facc15'; // yellow-400
        ctx.lineWidth = 2;
        ctx.shadowBlur = 10;
        ctx.shadowColor = '#eab308';

        ctx.beginPath();
        ctx.arc(0, 0, this.width / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Inner coin star/detail
        ctx.fillStyle = '#fef08a'; // yellow-200
        ctx.fillRect(-2, -5, 4, 10);
        ctx.fillRect(-5, -2, 10, 4);
        break;
      }

      case 'oil': {
        // Oil spill puddle
        ctx.fillStyle = '#0f172a'; // very dark slate
        ctx.strokeStyle = '#c084fc'; // purple border (neon spill effect)
        ctx.lineWidth = 1.5;
        ctx.shadowBlur = 6;
        ctx.shadowColor = '#c084fc';

        ctx.beginPath();
        // Draw irregular blob shape
        ctx.ellipse(cx, cy, this.width / 2, this.height / 2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Inner sheen details
        ctx.strokeStyle = '#a855f7';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(cx - 3, cy - 2, this.width / 4, this.height / 4, 0.2, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }

      case 'barrier': {
        // Road block barrier (construction stripes)
        ctx.translate(cx, cy);
        
        // Draw stands
        ctx.fillStyle = '#475569';
        ctx.fillRect(-this.width / 2 + 4, -this.height / 2, 4, this.height);
        ctx.fillRect(this.width / 2 - 8, -this.height / 2, 4, this.height);

        // Draw main board
        ctx.fillStyle = '#ea580c'; // orange
        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = 1;
        ctx.fillRect(-this.width / 2, -this.height / 3, this.width, this.height * 0.6);
        ctx.strokeRect(-this.width / 2, -this.height / 3, this.width, this.height * 0.6);

        // Stripes on the barrier
        ctx.fillStyle = '#ffffff';
        const stripeWidth = 6;
        const totalStripes = Math.floor(this.width / (stripeWidth * 2));
        
        ctx.save();
        ctx.beginPath();
        ctx.rect(-this.width / 2, -this.height / 3, this.width, this.height * 0.6);
        ctx.clip();
        
        for (let i = -totalStripes; i < totalStripes + 2; i++) {
          ctx.beginPath();
          ctx.moveTo(i * stripeWidth * 2 - 4, -this.height / 3);
          ctx.lineTo(i * stripeWidth * 2 + stripeWidth - 4, -this.height / 3);
          ctx.lineTo(i * stripeWidth * 2 + stripeWidth - 10, this.height * 0.3);
          ctx.lineTo(i * stripeWidth * 2 - 10, this.height * 0.3);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();

        // Neon warning lamp on top
        const lampOn = Math.floor(this.animTimer / 15) % 2 === 0;
        ctx.fillStyle = lampOn ? '#ef4444' : '#7f1d1d'; // flashing red warning lamp
        ctx.shadowBlur = lampOn ? 12 : 0;
        ctx.shadowColor = '#ef4444';
        ctx.beginPath();
        ctx.arc(0, -this.height / 2 - 2, 4, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'nitro': {
        // Neon green Nitro capsule
        ctx.translate(cx, cy);
        
        // Flashing power-up indicator
        const scale = 1.0 + Math.sin(this.animTimer * 0.1) * 0.08;
        ctx.scale(scale, scale);

        ctx.fillStyle = '#22c55e'; // green-500
        ctx.strokeStyle = '#4ade80'; // green-400
        ctx.lineWidth = 1.5;
        ctx.shadowBlur = 12;
        ctx.shadowColor = '#22c55e';

        // Draw capsule pill
        ctx.beginPath();
        ctx.ellipse(0, 0, this.width / 2, this.height / 2, 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Inner glowing 'N' letter
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('N', 0, 1);
        break;
      }

      case 'shield': {
        // Neon cyan shield item
        ctx.translate(cx, cy);
        
        // Flashing power-up indicator
        const scale = 1.0 + Math.cos(this.animTimer * 0.1) * 0.08;
        ctx.scale(scale, scale);

        ctx.fillStyle = '#06b6d4'; // cyan-500
        ctx.strokeStyle = '#22d3ee'; // cyan-400
        ctx.lineWidth = 1.5;
        ctx.shadowBlur = 12;
        ctx.shadowColor = '#06b6d4';

        // Draw shield polygon shape
        ctx.beginPath();
        ctx.moveTo(0, -this.height / 2);
        ctx.lineTo(this.width / 2, -this.height / 4);
        ctx.lineTo(this.width / 2, this.height / 8);
        ctx.lineTo(0, this.height / 2);
        ctx.lineTo(-this.width / 2, this.height / 8);
        ctx.lineTo(-this.width / 2, -this.height / 4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Inner white symbol
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('S', 0, 0);
        break;
      }
    }

    ctx.restore();
  }
}
