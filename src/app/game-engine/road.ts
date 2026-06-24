export class Road {
  public scrollOffset = 0;

  constructor(
    public width: number,
    public height: number,
    public lanes: number = 3
  ) {}

  update(speed: number) {
    // Scroll road downwards based on speed
    this.scrollOffset = (this.scrollOffset + speed) % 80; // 80 is the dash pattern repeat
  }

  getLaneX(laneIndex: number): number {
    const laneWidth = this.width / this.lanes;
    return laneIndex * laneWidth + laneWidth / 2;
  }

  draw(ctx: CanvasRenderingContext2D) {
    // Draw road asphalt
    ctx.fillStyle = '#11141a';
    ctx.fillRect(0, 0, this.width, this.height);

    // Draw side borders (neon purple glow)
    ctx.strokeStyle = '#a855f7'; // Purple neon
    ctx.lineWidth = 8;
    
    // Left boundary
    ctx.beginPath();
    ctx.moveTo(4, 0);
    ctx.lineTo(4, this.height);
    ctx.stroke();

    // Right boundary
    ctx.beginPath();
    ctx.moveTo(this.width - 4, 0);
    ctx.lineTo(this.width - 4, this.height);
    ctx.stroke();

    // Draw dashed lane markings (neon cyan)
    ctx.strokeStyle = '#22d3ee'; // Cyan neon
    ctx.lineWidth = 3;
    
    const laneWidth = this.width / this.lanes;
    const dashLength = 40;
    const gapLength = 40;
    const totalPatternLength = dashLength + gapLength;

    ctx.save();
    for (let i = 1; i < this.lanes; i++) {
      const x = i * laneWidth;
      ctx.beginPath();
      // Drawing individual dashed segments relative to the scrollOffset
      let y = -totalPatternLength + this.scrollOffset;
      while (y < this.height) {
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + dashLength);
        y += totalPatternLength;
      }
      ctx.stroke();
    }
    ctx.restore();
  }
}
