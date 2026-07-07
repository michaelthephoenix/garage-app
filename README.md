# Family Graph

An interactive family-tree app that models the family as a **graph** — so it can
represent real-world relationships (divorce, remarriage, adoption, step-parents,
half-siblings, guardianship) — but **renders it as a clean tree** with React Flow.

## The idea

- **The canvas is the app.** You land on an interactive knowledge-graph-style
  canvas, laid out from the most commonly shared ancestor downward. Generations
  are rows; couples sit side by side joined through a union dot; children hang
  from the dot.
- **Focus defines the view.** Clicking a person opens a details panel *and*
  re-centers the graph on them: their blood relatives become the visible "2D
  front view" of the 3D family graph.
- **Married-in families stay folded.** A spouse who joined the family shows a
  `+N` badge for their hidden relatives, and their immediate family appears
  faded in the background. Focus the spouse and the camera pans to *their*
  tree, while less-related people fade away.
- **Complexity is one click deep.** The canvas only shows person nodes,
  partner links, and parent-child links. Divorce, multiple marriages, adoption,
  step/half relationships and life events live in the right-side details panel
  and per-person profile pages.

## Data model

The graph is stored with five models (TypeScript in `src/types/family.ts`,
Prisma schema in `prisma/schema.prisma`):

| Model | Meaning |
| --- | --- |
| `Person` | a node in the graph |
| `Union` | a partnership: marriage, partners, divorced, remarried, … |
| `UnionPartner` | membership of a person in a union (many unions per person) |
| `ParentChild` | directed parent → child edge with a role: biological, adoptive, step, foster, guardian |
| `LifeEvent` | dated facts on a person: birth, marriage, divorce, adoption, … |

The app currently persists to `localStorage` through a client-side store
(`src/lib/store.tsx`) and ships with a demo family that exercises the hard
cases. The Prisma schema is the target for wiring up a real database later.

## Key modules

- `src/lib/kinship.ts` — graph algorithms: blood-kin closure, visibility tiers
  (focus / core / faded ghost), generation assignment, sibling classification.
- `src/lib/layout.ts` — turns the graph into positioned nodes: generation rows,
  couples kept adjacent (including remarriage chains), barycenter ordering,
  union junction dots.
- `src/components/canvas/` — React Flow canvas, custom person/union nodes,
  toolbar with expand/collapse generation controls.
- `src/components/sidebar/LeftSidebar.tsx` — people list, add person, add
  relationship.
- `src/components/details/DetailsPanel.tsx` — the right-side panel where the
  hidden complexity lives.
- `src/app/person/[id]/page.tsx` — full profile page per person.

## Run it

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Use **Reset to demo
family** in the sidebar footer to restore the sample data at any time.
