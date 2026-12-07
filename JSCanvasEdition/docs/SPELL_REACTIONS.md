# Spell reactions and field mechanics

The central `SpellReactions` system owns bounded target-local statuses. A secondary hit follows the normal armor, guardian, Ascension and damage-statistics pipeline but cannot trigger another reaction. Each target has a shared 0.65 s reaction gate. Bosses receive 35% of base reaction damage; elites receive 75%. The report in the Grimoire is a breakdown of damage already included in the triggering spell total, not an additional total.

| Reaction | Prerequisite | Trigger |
| --- | --- | --- |
| Searing Moon | Lunar Mark | Meteor impact or Cinder Halo ignition |
| Cryo-Conduction | Glacier crystal or Conductive | Chain Lightning or Glacial Seed respectively |
| Singularity Impact | Rift mark or Cinder Fracture | Meteor or Rift |
| Briar Lock | Rift mark | Thorn Sigil |
| Icebreaker | Winter Star crystal | Heavy Cannon |
| Soul Fracture | Soul Scar | Arcane Bolt or Soulstorm |
| Frozen Barrage | Frozen target and Frost Nova ownership | Crimson Fan |
| Moonburst | Three lunar marks | Wisp attack |
| Overload | Three conductive marks | Thunder Crown |
| Arcane Fracture | Three fracture stacks | Shattered Moon critical |
| Execution Fan | Enemy below 30% HP | Burst Heavy |

## Persistent areas and limits

- Meteor fragments hit 2–4 distinct nearby targets outside the primary radius. Solar Ruin adds a 2.4-second Burning Crater. Rank VIII / Mastery IV unlocks Solar Charge: three successful impacts charge the next meteor (+35% impact weight, +15% radius).
- Winter Star leaves a 2.4-second frost lattice. Craters and lattices each have six independent live locations, overlap merges, and a 0.6-second shared target gate.
- Briar Court uses one shared network plan: at most 24 nearest candidate fields, six links and two links per field. Linked overlap applies Rooted and secondary thorn damage at most once per 0.65 s.
- Frost Nova applies brittle and ice accumulation; three stacks briefly freeze. Rank III adds bounded knockback.
- Moon Wisps gain a rotating 48-second cycle at Rank VIII or Mastery IV: New, Waxing (+12% range, capped at 420), Full (+18% strike power), Waning (15% shorter ward cooldown). Hunting strikes prefer marked targets and show a return arc.
- The hostile meteor marker retains the original collision circle and countdown; player meteors use a separate allied style.

## Checkpoints

Status fields, Solar Charge, meteor charge state, persistent fields, hazard meteor flags and reaction damage statistics are serialized. Missing fields in older saves are initialized to defaults. Cosmetic effects are rebuilt, not stored. The version and existing schema numbers are unchanged.

## Validation

```sh
node JSCanvasEdition/tests/run.mjs
python -m unittest discover -s JSCanvasEdition/tests -p test_assets.py
python scripts/sync_version.py --check
python scripts/check_license.py
```

The deterministic tests cover reaction ownership, cooldown, damage attribution, save/restore, secondary-hit isolation, fields, moon phases, solar charge and network bounds. Browser playtesting and dense-scene profiling remain separate verification tasks.
