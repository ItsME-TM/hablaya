3D heroes for the HablaYa wardrobe (see src/data/heroes.ts)
==========================================================

Put .glb files here with EXACTLY these names. A hero whose file is missing shows "Coming soon".

  knight.glb           <- KayKit Character Pack: Adventurers  -> Knight.glb
  mage.glb             <- KayKit Character Pack: Adventurers  -> Mage.glb
  rogue.glb            <- KayKit Character Pack: Adventurers  -> Rogue.glb
  barbarian.glb        <- KayKit Character Pack: Adventurers  -> Barbarian.glb
  ranger.glb           <- KayKit Character Pack: Adventurers  -> Ranger.glb
  skeleton-knight.glb  <- KayKit Character Pack: Skeletons    -> Skeleton_Warrior.glb
  skeleton-mage.glb    <- KayKit Character Pack: Skeletons    -> Skeleton_Mage.glb
  dragon.glb           <- Quaternius Ultimate Monsters        -> Flying/glTF/Dragon.gltf, packed to .glb

Shared animations (KayKit characters have none of their own):
  animations.glb           <- KayKit pack: Animations/gltf/Rig_Medium/Rig_Medium_General.glb (Idle, Interact...)
  animations-movement.glb  <- KayKit pack: Animations/gltf/Rig_Medium/Rig_Medium_MovementBasic.glb (Jump, Walk...)
                           Only used for models that have no animations of their own.

All three packs are CC0 (free, commercial use OK, no credit needed):
  https://kaylousberg.itch.io/kaykit-adventurers
  https://kaylousberg.itch.io/kaykit-skeletons
  https://kaylousberg.itch.io/kaykit-character-animations
  https://quaternius.com  (Ultimate Monsters)

If a pack only has .fbx / .gltf + .bin: open it in Blender -> File -> Export -> glTF 2.0, format "glTF Binary (.glb)".
Keep each file small (under ~3 MB) so phones load it quickly.
