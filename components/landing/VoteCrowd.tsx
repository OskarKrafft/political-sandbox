"use client";

import { useEffect, useRef } from 'react';
import { prefersReducedMotion } from '@/lib/motion';
import { campSpot, chamberSpots, FIGURE_HEIGHT, planCrowd, type CrowdPlan, type Side, type Spot, type Tally } from './crowd';

export interface CrowdParty { id: string; seats: number; /** A CSS custom property holding the colour. */ token: string }

interface Figure { party: number; x: number; y: number; from: Spot; to: Spot; start: number; duration: number; side: Side | null; push: Spot }

const RUN_MS = 760;
const STAGGER_MS = 620;
/** A stable small irregularity per figure, so that the crowd does not move like a machine. */
const jitter = (index: number) => ((index * 7919) % 101) / 101;

/**
 * 630 game figures, one per member of the Bundestag, in their party's colour. Without `votes` they sit in the chamber;
 * with them they run to the side they vote for, hop by hop, and stand there as high as they are many. The line is the
 * votes needed; the empty outlines below it are the votes still missing. A pointer parts the crowd. With reduced
 * motion the figures simply stand where they belong. Everything the picture says also stands in the text beside it.
 */
export function VoteCrowd({ parties, votes, tally, needed, className }: {
  parties: CrowdParty[];
  votes: Record<string, Side> | null;
  tally: Tally;
  needed: number;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const move = useRef<(() => void) | null>(null);
  const goal = useRef({ votes, tally, needed });

  useEffect(() => { goal.current = { votes, tally, needed }; move.current?.(); }, [votes, tally, needed]);

  useEffect(() => {
    const canvas = canvasRef.current;
    // jsdom has no canvas: the screen works without the picture.
    const context = typeof CanvasRenderingContext2D === 'undefined' ? null : canvas?.getContext('2d');
    if (!canvas || !context) return;
    const styles = getComputedStyle(canvas);
    const colour = (token: string) => styles.getPropertyValue(token).trim() || '#000';
    const ink = colour('--color-foreground');
    const ground = colour('--color-background');
    const colours = parties.map(party => colour(party.token));
    const owners = parties.flatMap((party, index) => Array<number>(party.seats).fill(index));
    const figures: Figure[] = owners.map(party => ({ party, x: 0, y: 0, from: { x: 0, y: 0 }, to: { x: 0, y: 0 }, start: 0, duration: 0, side: null, push: { x: 0, y: 0 } }));
    let width = 0, height = 0, scale = 1, pitch = 8, frame = 0, settledAt = 0;
    let plan: CrowdPlan | null = null;
    let line = { from: 0, to: 0, start: 0 };
    let pointer: Spot | null = null;
    let sprites: HTMLCanvasElement[] = [];

    const outline = (target: CanvasRenderingContext2D, w: number) => {
      // A game figure: a round head on a flared body.
      const h = w * FIGURE_HEIGHT;
      target.beginPath();
      target.moveTo(w * 0.06, h * 0.97);
      target.quadraticCurveTo(w * 0.1, h * 0.72, w * 0.34, h * 0.5);
      target.arc(w * 0.5, h * 0.27, w * 0.33, Math.PI * 0.72, Math.PI * 0.28);
      target.quadraticCurveTo(w * 0.9, h * 0.72, w * 0.94, h * 0.97);
      target.closePath();
    };
    const sprite = (fill: string | null) => {
      const image = document.createElement('canvas');
      image.width = Math.ceil(pitch * scale) + 2;
      image.height = Math.ceil(pitch * FIGURE_HEIGHT * scale) + 2;
      const target = image.getContext('2d')!;
      target.scale(scale, scale);
      outline(target, pitch);
      if (fill) { target.fillStyle = fill; target.fill(); target.strokeStyle = ground; target.lineWidth = Math.max(0.7, pitch * 0.07); target.stroke(); }
      else { target.fillStyle = ground; target.fill(); target.strokeStyle = ink; target.lineWidth = Math.max(0.8, pitch * 0.07); target.stroke(); }
      return image;
    };

    const draw = (now: number) => {
      context.setTransform(scale, 0, 0, scale, 0, 0);
      context.clearRect(0, 0, width, height);
      let busy = false;
      const paint = (image: HTMLCanvasElement, x: number, y: number) =>
        context.drawImage(image, x - pitch / 2, y - pitch * FIGURE_HEIGHT, image.width / scale, image.height / scale);
      const { votes: cast, tally: count, needed: target } = goal.current;
      const arrived = settledAt > 0 && now >= settledAt;
      if (cast && plan && !arrived) busy = true;

      // The empty places: the votes that are missing.
      const missing = cast && plan ? Math.max(0, target - count.yes) : 0;
      const open: (Spot & { alpha: number })[] = [];
      if (plan && missing) {
        const shown = Math.min(1, Math.max(0, (now - (settledAt - 380)) / 380));
        if (shown > 0) for (let index = 0; index < missing; index++) open.push({ ...campSpot(plan, 'yes', count.yes + index), alpha: shown });
      }

      const cheer = cast && !missing && arrived ? (now - settledAt) / 1000 : -1;
      if (cheer >= 0 && cheer < 1.7) busy = true;
      const order = figures.map((figure, index) => {
        const progress = figure.duration ? Math.min(1, Math.max(0, (now - figure.start) / figure.duration)) : 1;
        if (progress < 1) busy = true;
        const eased = progress < 0.5 ? 2 * progress * progress : 1 - ((-2 * progress + 2) ** 2) / 2;
        figure.x = figure.from.x + (figure.to.x - figure.from.x) * eased;
        const foot = figure.from.y + (figure.to.y - figure.from.y) * eased;
        const distance = Math.hypot(figure.to.x - figure.from.x, figure.to.y - figure.from.y);
        const hops = Math.max(1, Math.round(distance / (pitch * 9)));
        const hop = progress > 0 && progress < 1 ? Math.abs(Math.sin(progress * Math.PI * hops)) * Math.min(pitch * 1.7, distance * 0.3) : 0;
        // A majority cheers: a wave from left to right through the yes camp.
        const wave = cheer >= 0 && figure.side === 'yes' ? Math.max(0, Math.sin((cheer * 3 - figure.x / width * 2.4) * Math.PI)) * Math.max(0, 1 - cheer / 1.7) * pitch * 0.9 : 0;
        figure.y = foot;
        // The pointer parts the crowd; it closes again behind it.
        let aim = { x: 0, y: 0 };
        if (pointer) {
          const dx = figure.x - pointer.x, dy = figure.y - pitch * 0.8 - pointer.y, reach = Math.max(34, pitch * 3.4), far = Math.hypot(dx, dy) || 1;
          if (far < reach) { const force = (1 - far / reach) * reach * 0.6; aim = { x: dx / far * force, y: dy / far * force }; }
        }
        figure.push.x += (aim.x - figure.push.x) * 0.22;
        figure.push.y += (aim.y - figure.push.y) * 0.22;
        if (Math.abs(figure.push.x - aim.x) + Math.abs(figure.push.y - aim.y) > 0.1) busy = true;
        return { index, x: figure.x + figure.push.x, y: foot - hop - wave + figure.push.y, depth: foot };
      }).sort((a, b) => a.depth - b.depth);
      let at = 0;
      const empties = open.sort((a, b) => a.y - b.y);
      const paintEmpty = (spot: Spot & { alpha: number }) => { context.globalAlpha = spot.alpha; paint(sprites[parties.length], spot.x, spot.y); context.globalAlpha = 1; };
      for (const figure of order) {
        while (at < empties.length && empties[at].y <= figure.depth) paintEmpty(empties[at++]);
        paint(sprites[figures[figure.index].party], figure.x, figure.y);
      }
      while (at < empties.length) paintEmpty(empties[at++]);

      if (cast && plan) {
        const progress = Math.min(1, Math.max(0, (now - line.start) / 900));
        if (progress < 1) busy = true;
        const eased = 1 - (1 - progress) ** 3;
        const y = line.from + (line.to - line.from) * eased;
        context.fillStyle = ink;
        context.fillRect(0, y - 1.5, width * (line.from === line.to ? eased : 1), 3);
        // The votes needed, on the line, in the gap beside the yes camp.
        if (line.from !== line.to || progress > 0.5) {
          context.font = `800 13px ${styles.fontFamily}`;
          const words = String(target), pill = context.measureText(words).width + 14;
          const middle = plan.zones.yes.width + (plan.three ? plan.zones.abstain.x - plan.zones.yes.width : plan.zones.no.x - plan.zones.yes.width) / 2;
          context.beginPath();
          context.roundRect(middle - pill / 2, y - 11, pill, 22, 3);
          context.fill();
          context.fillStyle = ground;
          context.textAlign = 'center'; context.textBaseline = 'middle';
          context.fillText(words, middle, y + 1);
        }
      }
      frame = busy ? requestAnimationFrame(draw) : 0;
    };
    const wake = () => { if (!frame) frame = requestAnimationFrame(draw); };

    const place = (instantly: boolean) => {
      const { votes: cast, tally: count, needed: target } = goal.current;
      const now = performance.now();
      const before = plan;
      let next: (Spot & { side: Side | null })[];
      if (cast) {
        plan = planCrowd(width, height, count, target);
        const ranks: Record<Side, number> = { yes: 0, abstain: 0, no: 0 };
        const current = plan;
        next = figures.map(figure => { const side = cast[parties[figure.party].id] ?? 'abstain'; return { ...campSpot(current, side, ranks[side]++), side }; });
        line = { from: before ? before.lineY : plan.lineY, to: plan.lineY, start: now + (before ? 0 : RUN_MS) };
        pitch = plan.pitch;
      } else {
        plan = null;
        const chamber = chamberSpots(width, height, figures.length);
        next = chamber.spots.map(spot => ({ ...spot, side: null }));
        pitch = chamber.pitch;
      }
      settledAt = 0;
      figures.forEach((figure, index) => {
        const spot = next[index];
        figure.from = instantly ? spot : { x: figure.x, y: figure.y };
        figure.to = spot;
        const still = Math.hypot(spot.x - figure.x, spot.y - figure.y) < 1;
        figure.start = now + jitter(index) * STAGGER_MS;
        figure.duration = instantly || still ? 0 : RUN_MS + jitter(index * 3 + 1) * 240;
        figure.side = spot.side;
        settledAt = Math.max(settledAt, figure.start + figure.duration);
      });
      if (instantly) { settledAt = now - 10_000; line = { from: line.to, to: line.to, start: now - 10_000 }; }
      sprites = [...colours.map(value => sprite(value)), sprite(null)];
      wake();
    };

    const still = prefersReducedMotion();
    move.current = () => place(still);
    const resize = new ResizeObserver(() => {
      const box = canvas.getBoundingClientRect();
      if (!box.width || !box.height || (Math.abs(box.width - width) < 1 && Math.abs(box.height - height) < 1)) return;
      width = box.width; height = box.height; scale = Math.min(3, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * scale); canvas.height = Math.round(height * scale);
      place(true);
    });
    resize.observe(canvas);
    const track = (event: PointerEvent) => { const box = canvas.getBoundingClientRect(); pointer = { x: event.clientX - box.left, y: event.clientY - box.top }; wake(); };
    const release = () => { pointer = null; wake(); };
    if (!still) {
      canvas.addEventListener('pointermove', track);
      canvas.addEventListener('pointerdown', track);
      for (const name of ['pointerleave', 'pointerup', 'pointercancel']) canvas.addEventListener(name, release);
    }
    return () => { move.current = null; resize.disconnect(); cancelAnimationFrame(frame); canvas.removeEventListener('pointermove', track); canvas.removeEventListener('pointerdown', track); for (const name of ['pointerleave', 'pointerup', 'pointercancel']) canvas.removeEventListener(name, release); };
  }, [parties]);

  return <canvas ref={canvasRef} aria-hidden="true" className={className} style={{ touchAction: 'pan-y' }} />;
}
