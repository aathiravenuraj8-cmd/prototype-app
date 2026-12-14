import {
  forceCenter,
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  forceX,
  forceY,
  type SimulationNodeDatum,
} from 'd3-force';
import { useReducedMotion } from 'framer-motion';
import { useMemo } from 'react';
import type { GLink, GNode, NodeKind } from './demoData';

const W = 640;
const H = 440;
const COLOR: Record<NodeKind, string> = {
  victim: '#00e5ff',
  hub: '#ff2e88',
  layer: '#ffc53d',
  cashout: '#a259ff',
};
const RADIUS: Record<NodeKind, number> = { victim: 8, hub: 20, layer: 12, cashout: 11 };
const LINK: Record<GLink['kind'], string> = { victim: '#ff2e88', layer: '#ffc53d', cashout: '#a259ff' };

type SimNode = GNode & SimulationNodeDatum;

/**
 * Neon force graph. The layout is computed once (300 synchronous ticks), so
 * nothing re-layouts per frame. Only small "money" particles move along the
 * edges, and they are left out when the user prefers reduced motion.
 */
export function MuleGraph({ nodes, links }: { nodes: GNode[]; links: GLink[] }) {
  const reduce = useReducedMotion();

  const layout = useMemo(() => {
    const simNodes: SimNode[] = nodes.map((n) => ({ ...n }));
    const simLinks = links.map((l) => ({ ...l }));

    // Each ring (connected component) gets its own anchor so separate rings sit side by side
    // instead of repelling each other into the corners.
    const parent = new Map(nodes.map((n) => [n.id, n.id]));
    const find = (id: string): string => {
      const p = parent.get(id)!;
      if (p === id) return id;
      const root = find(p);
      parent.set(id, root);
      return root;
    };
    for (const l of links) parent.set(find(l.source), find(l.target));
    const roots = [...new Set(nodes.map((n) => find(n.id)))];
    const anchorX = new Map(roots.map((r, i) => [r, ((i + 0.5) / roots.length) * W]));

    const sim = forceSimulation(simNodes)
      .force(
        'link',
        forceLink<
          SimNode,
          (typeof simLinks)[number] & { source: string | SimNode; target: string | SimNode }
        >(simLinks)
          .id((d) => d.id)
          .distance((l) => (l.kind === 'victim' ? 70 : 95))
          .strength(0.9),
      )
      .force('charge', forceManyBody().strength(-220).distanceMax(220))
      .force(
        'collide',
        forceCollide<SimNode>().radius((d) => RADIUS[d.kind] + 10),
      )
      .force('x', forceX<SimNode>((d) => anchorX.get(find(d.id)) ?? W / 2).strength(0.14))
      .force('y', forceY<SimNode>(H / 2).strength(0.14))
      .force('center', forceCenter(W / 2, H / 2))
      .stop();
    for (let i = 0; i < 300; i++) sim.tick();

    // Fit the finished layout into the view box (uniform scale, never upscaled past 1.15).
    const PAD = 36;
    const xs = simNodes.map((n) => n.x ?? 0);
    const ys = simNodes.map((n) => n.y ?? 0);
    const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const k = Math.min(
      1.15,
      (W - PAD * 2) / Math.max(1, maxX - minX),
      (H - PAD * 2 - 16) / Math.max(1, maxY - minY),
    );
    const ox = (W - (maxX - minX) * k) / 2;
    const oy = (H - 16 - (maxY - minY) * k) / 2;
    const pos = new Map(
      simNodes.map((n) => [n.id, { x: ox + ((n.x ?? 0) - minX) * k, y: oy + ((n.y ?? 0) - minY) * k }]),
    );
    return {
      nodes: simNodes.map((n) => ({ ...n, ...pos.get(n.id)! })),
      links: links.map((l) => ({ ...l, s: pos.get(l.source)!, t: pos.get(l.target)! })),
    };
  }, [nodes, links]);

  const hubs = layout.nodes.filter((n) => n.kind === 'hub');

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="h-auto w-full"
      role="img"
      aria-label={`Mule-ring network: ${hubs.length} hub accounts receiving money from ${layout.nodes.filter((n) => n.kind === 'victim').length} victims`}
    >
      <defs>
        <filter id="neon" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="3.2" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <g filter="url(#neon)" fill="none" strokeWidth="1.7">
        {layout.links.map((l, i) => (
          <path
            key={i}
            id={`edge-${i}`}
            d={`M${l.s.x},${l.s.y} L${l.t.x},${l.t.y}`}
            stroke={LINK[l.kind]}
            strokeOpacity={0.85}
            strokeDasharray={l.kind === 'layer' ? '6 5' : undefined}
          />
        ))}
      </g>
      {!reduce && (
        <g>
          {layout.links.map((l, i) => (
            <circle key={i} r="2.6" fill={LINK[l.kind]} opacity="0.95">
              <animateMotion
                dur={`${1.6 + (i % 5) * 0.35}s`}
                repeatCount="indefinite"
                begin={`${(i % 7) * 0.2}s`}
              >
                <mpath href={`#edge-${i}`} />
              </animateMotion>
            </circle>
          ))}
        </g>
      )}
      <g filter="url(#neon)">
        {layout.nodes.map((n) => (
          <circle key={n.id} cx={n.x} cy={n.y} r={RADIUS[n.kind]} fill={COLOR[n.kind]}>
            <title>
              {n.label} ({n.kind})
            </title>
            {n.kind === 'hub' && !reduce && (
              <animate
                attributeName="r"
                values={`${RADIUS.hub};${RADIUS.hub + 3};${RADIUS.hub}`}
                dur="1.8s"
                repeatCount="indefinite"
              />
            )}
          </circle>
        ))}
      </g>
      {layout.nodes
        .filter((n) => n.kind !== 'victim')
        .map((n) => (
          <text
            key={`t-${n.id}`}
            x={n.x}
            y={n.y + RADIUS[n.kind] + 15}
            textAnchor="middle"
            fontSize={n.kind === 'hub' ? 12.5 : 10.5}
            fontWeight={n.kind === 'hub' ? 700 : 500}
            fill={n.kind === 'hub' ? '#ff8fc0' : n.kind === 'layer' ? '#ffd673' : '#c9a6ff'}
            stroke="#080b1f"
            strokeWidth="5"
            paintOrder="stroke"
          >
            {n.kind === 'hub' ? `${n.label} · mule hub` : n.kind === 'layer' ? 'layer-1' : 'cash-out'}
          </text>
        ))}
    </svg>
  );
}
