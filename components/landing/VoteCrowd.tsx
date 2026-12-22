"use client";

import { useEffect, useRef } from 'react';
import { prefersReducedMotion } from '@/lib/motion';
import { campSpot, chamberSpots, FIGURE_HEIGHT, planCrowd, type CrowdPlan, type Side, type Spot, type Tally } from './crowd';

export interface CrowdParty { id: string; seats: number; /** A CSS custom property holding the colour. */ token: string }

/** How far the members are on their way: 0 seated in the chamber, 1 on the side they vote for. */
export interface Walk { to: number; /** Set by hand: the figures follow at once instead of walking there. */ byHand: boolean }

interface Figure { party: number; seat: Spot; from: Spot; to: Spot; push: Spot; side: Side }

/** From the seats to the sides: slow enough to follow a group on its way (playtest, December 22: "ändert sich zu schnell"). */
const WALK_MS = 3200;
/** From one side to another, when the idea changes. */
const CHANGE_MS = 1300;
const CHANGE_STAGGER_MS = 900;
/** The last figure sets off this much later than the first, in lengths of one figure's way. */
const SPREAD = 0.7;
const FADE_MS = 380;
/** A stable small irregularity per figure, so that the crowd does not move like a machine. */
const jitter = (index: number) => ((index * 7919) % 101) / 101;
const clamp = (value: number) => Math.min(1, Math.max(0, value));
const ease = (value: number) => (value < 0.5 ? 2 * value * value : 1 - ((-2 * value + 2) ** 2) / 2);

/**
 * 630 game figures, one per member of the Bundestag, in their party's colour. `walk` says how far they are between
 * their seat in the chamber and the side they vote for, in either direction: they walk there hop by hop, or follow the
 * hand. On their side they stand as high as they are many. The line is the votes needed; the empty outlines below it
 * are the votes still missing. A pointer parts the crowd. With reduced motion the figures simply stand where they
 * belong. `onProgress` reports the way walked. Everything the picture says also stands in the text beside it.
 */
export function VoteCrowd({ parties, votes, tally, needed, walk, onProgress, className }: {
  parties: CrowdParty[];
  votes: Record<string, Side>;
  tally: Tally;
  needed: number;
  walk: Walk;
  onProgress?: (progress: number) => void;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const change = useRef<(() => void) | null>(null);
  const go = useRef<(() => void) | null>(null);
  const goal = useRef({ votes, tally, needed });
  const way = useRef(walk);
  const report = useRef(onProgress);

  useEffect(() => { report.current = onProgress; }, [onProgress]);
  useEffect(() => { goal.current = { votes, tally, needed }; change.current?.(); }, [votes, tally, needed]);
  useEffect(() => { way.current = walk; if (go.current) go.current(); else report.current?.(walk.to); }, [walk]);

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
    const nowhere = { x: 0, y: 0 };
    const figures: Figure[] = parties.flatMap((party, index) => Array.from({ length: party.seats }, (): Figure => ({ party: index, seat: nowhere, from: nowhere, to: nowhere, push: { x: 0, y: 0 }, side: 'abstain' })));
    const still = prefersReducedMotion();
    let width = 0, height = 0, scale = 1, frame = 0, last = 0, settledAt = 0;
    /** The way walked, and when the sides last changed. */
    let walked = still ? way.current.to : 0, changedAt = 0;
    /** A figure's width in the chamber, and on its side before and after a change; sprites are drawn at the largest. */
    let seatPitch = 8, oldPitch = 8, pitch = 8, spritePitch = 8;
    let oldLine = 0;
    let plan: CrowdPlan | null = null;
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
      image.width = Math.ceil(spritePitch * scale) + 2;
      image.height = Math.ceil(spritePitch * FIGURE_HEIGHT * scale) + 2;
      const target = image.getContext('2d')!;
      target.scale(scale, scale);
      outline(target, spritePitch);
      target.fillStyle = fill ?? ground; target.fill();
      target.strokeStyle = fill ? ground : ink; target.lineWidth = Math.max(fill ? 0.7 : 0.8, spritePitch * 0.07); target.stroke();
      return image;
    };

    const changeOf = (index: number, now: number) => ease(clamp((now - changedAt - jitter(index) * CHANGE_STAGGER_MS) / CHANGE_MS));
    const between = (from: Spot, to: Spot, share: number): Spot => ({ x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share });
    /** The height of a hop on the way from one place to another. */
    const hopOf = (from: Spot, to: Spot, share: number, size: number) => {
      if (share <= 0 || share >= 1) return 0;
      const distance = Math.hypot(to.x - from.x, to.y - from.y);
      const hops = Math.max(1, Math.round(distance / (size * 9)));
      return Math.abs(Math.sin(share * Math.PI * hops)) * Math.min(size * 1.7, distance * 0.3);
    };

    const draw = (now: number) => {
      frame = 0;
      if (!plan) return;
      const { to, byHand } = way.current;
      // A frame after a pause counts as one frame, not as the whole pause.
      const step = Math.min(50, now - last) / WALK_MS;
      last = now;
      if (walked !== to) {
        walked = byHand || still ? to : to > walked ? Math.min(to, walked + step) : Math.max(to, walked - step);
        report.current?.(walked);
      }
      const { tally: count, needed: target } = goal.current;
      const changed = clamp((now - changedAt) / (CHANGE_MS + CHANGE_STAGGER_MS));
      const there = walked === 1 && changed === 1;
      if (!there) settledAt = 0; else if (!settledAt) settledAt = now;
      let busy = walked !== to || changed < 1 || (there && now - settledAt < FADE_MS);

      const size = seatPitch + (oldPitch + (pitch - oldPitch) * changed - seatPitch) * walked;
      context.setTransform(scale, 0, 0, scale, 0, 0);
      context.clearRect(0, 0, width, height);
      const paint = (image: HTMLCanvasElement, x: number, y: number) =>
        context.drawImage(image, x - size / 2, y - size * FIGURE_HEIGHT, image.width / scale * (size / spritePitch), image.height / scale * (size / spritePitch));

      // The empty places: the votes that are missing, once everyone stands.
      const missing = Math.max(0, target - count.yes);
      const empties: Spot[] = [];
      if (there) for (let index = 0; index < missing; index++) empties.push(campSpot(plan, 'yes', count.yes + index));
      empties.sort((a, b) => a.y - b.y);
      const shown = still ? 1 : clamp((now - settledAt) / FADE_MS);

      const cheer = there && !missing && !still ? (now - settledAt) / 1000 : -1;
      if (cheer >= 0 && cheer < 1.7) busy = true;
      const order = figures.map((figure, index) => {
        const switched = changeOf(index, now);
        const camp = between(figure.from, figure.to, switched);
        const way = ease(clamp(walked * (1 + SPREAD) - jitter(index) * SPREAD));
        const place = between(figure.seat, camp, way);
        const hop = hopOf(figure.seat, camp, way, size) + hopOf(figure.from, figure.to, switched, size) * way;
        // A majority cheers: a wave from left to right through the yes camp.
        const wave = cheer >= 0 && figure.side === 'yes' ? Math.max(0, Math.sin((cheer * 3 - place.x / width * 2.4) * Math.PI)) * Math.max(0, 1 - cheer / 1.7) * size * 0.9 : 0;
        // The pointer parts the crowd; it closes again behind it.
        let aim = { x: 0, y: 0 };
        if (pointer) {
          const dx = place.x - pointer.x, dy = place.y - size * 0.8 - pointer.y, reach = Math.max(34, size * 3.4), far = Math.hypot(dx, dy) || 1;
          if (far < reach) { const force = (1 - far / reach) * reach * 0.6; aim = { x: dx / far * force, y: dy / far * force }; }
        }
        figure.push.x += (aim.x - figure.push.x) * 0.22;
        figure.push.y += (aim.y - figure.push.y) * 0.22;
        if (Math.abs(figure.push.x - aim.x) + Math.abs(figure.push.y - aim.y) > 0.1) busy = true;
        return { party: figure.party, x: place.x + figure.push.x, y: place.y - hop - wave + figure.push.y, depth: place.y };
      }).sort((a, b) => a.depth - b.depth);
      let at = 0;
      const paintEmpty = (spot: Spot) => { context.globalAlpha = shown; paint(sprites[parties.length], spot.x, spot.y); context.globalAlpha = 1; };
      for (const figure of order) {
        while (at < empties.length && empties[at].y <= figure.depth) paintEmpty(empties[at++]);
        paint(sprites[figure.party], figure.x, figure.y);
      }
      while (at < empties.length) paintEmpty(empties[at++]);

      // The votes needed: the line comes in while the members gather, its number in the gap beside the yes camp.
      const seen = clamp((walked - 0.55) / 0.35);
      if (seen > 0) {
        const y = oldLine + (plan.lineY - oldLine) * ease(changed);
        context.globalAlpha = seen;
        context.fillStyle = ink;
        context.fillRect(0, y - 1.5, width * seen, 3);
        context.font = `800 13px ${styles.fontFamily}`;
        const words = String(target), pill = context.measureText(words).width + 14;
        const middle = plan.zones.yes.width + (plan.three ? plan.zones.abstain.x - plan.zones.yes.width : plan.zones.no.x - plan.zones.yes.width) / 2;
        context.beginPath();
        context.roundRect(middle - pill / 2, y - 11, pill, 22, 3);
        context.fill();
        context.fillStyle = ground;
        context.textAlign = 'center'; context.textBaseline = 'middle';
        context.fillText(words, middle, y + 1);
        context.globalAlpha = 1;
      }
      if (busy) frame = requestAnimationFrame(draw);
    };
    const wake = () => { if (!frame) { last = performance.now(); frame = requestAnimationFrame(draw); } };

    /** Everyone's place, seated and voting. Figures already on a side change over from where they are. */
    const place = (instantly: boolean) => {
      if (!width) return;
      const { votes: cast, tally: count, needed: target } = goal.current;
      const now = performance.now();
      const before = plan;
      const current = planCrowd(width, height, count, target);
      const chamber = chamberSpots(width, height, figures.length);
      const fresh = instantly || !before;
      const share = clamp((now - changedAt) / (CHANGE_MS + CHANGE_STAGGER_MS));
      oldPitch = fresh ? current.pitch : oldPitch + (pitch - oldPitch) * share;
      oldLine = fresh ? current.lineY : oldLine + (before.lineY - oldLine) * ease(share);
      const ranks: Record<Side, number> = { yes: 0, abstain: 0, no: 0 };
      figures.forEach((figure, index) => {
        const side = cast[parties[figure.party].id] ?? 'abstain';
        const spot = campSpot(current, side, ranks[side]++);
        figure.from = fresh ? spot : between(figure.from, figure.to, changeOf(index, now));
        figure.to = spot;
        figure.seat = chamber.spots[index];
        figure.side = side;
      });
      plan = current;
      pitch = current.pitch;
      seatPitch = chamber.pitch;
      spritePitch = Math.max(seatPitch, oldPitch, pitch);
      changedAt = fresh ? now - CHANGE_MS - CHANGE_STAGGER_MS : now;
      settledAt = 0;
      sprites = [...colours.map(value => sprite(value)), sprite(null)];
      wake();
    };

    change.current = () => place(still);
    go.current = wake;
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
    return () => { change.current = null; go.current = null; resize.disconnect(); cancelAnimationFrame(frame); canvas.removeEventListener('pointermove', track); canvas.removeEventListener('pointerdown', track); for (const name of ['pointerleave', 'pointerup', 'pointercancel']) canvas.removeEventListener(name, release); };
  }, [parties]);

  return <canvas ref={canvasRef} aria-hidden="true" className={className} style={{ touchAction: 'pan-y' }} />;
}
