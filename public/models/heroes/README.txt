3D heroes & creatures for the HablaYa wardrobe (see src/data/heroes.ts)
======================================================================

Put .glb files here with EXACTLY these names. A hero whose file is missing shows "Coming soon".

  knight.glb           <- KayKit Character Pack: Adventurers  -> Knight.glb
  mage.glb             <- KayKit Character Pack: Adventurers  -> Mage.glb
  rogue.glb            <- KayKit Character Pack: Adventurers  -> Rogue.glb
  barbarian.glb        <- KayKit Character Pack: Adventurers  -> Barbarian.glb
  ranger.glb           <- KayKit Character Pack: Adventurers  -> Ranger.glb
  skeleton-minion.glb  <- KayKit Character Pack: Skeletons    -> Skeleton_Minion.glb (stripped)
  skeleton-knight.glb  <- KayKit Character Pack: Skeletons    -> Skeleton_Warrior.glb
  skeleton-mage.glb    <- KayKit Character Pack: Skeletons    -> Skeleton_Mage.glb
  skeleton-rogue.glb   <- KayKit Character Pack: Skeletons    -> Skeleton_Rogue.glb (stripped)
  fox.glb              <- Quaternius Ultimate Animated Animals -> Fox.glb
  trex.glb             <- Quaternius Dinosaurs                  -> Trex.glb
  mech.glb             <- Quaternius Mech Pack                  -> George.glb (512px texture)
  unicorn.glb          <- Grab3D CC0                            -> low-poly-unicorn.glb
  spirit-stag.glb      <- Grab3D CC0                            -> spirit-stag (Draco)
  kitsune.glb          <- Grab3D CC0                            -> kitsune-fox (Draco)
  griffin.glb          <- Grab3D CC0                            -> griffin (Draco)
  fire-dragon.glb      <- Grab3D CC0                            -> low-poly-dragon.glb
  dragon.glb           <- Grab3D CC0                            -> cartoon-dragon (Draco)
  phoenix.glb          <- Grab3D CC0                            -> phoenix (Draco)

Shared animations (KayKit characters have none of their own):
  animations.glb           <- KayKit pack: Animations/gltf/Rig_Medium/Rig_Medium_General.glb (Idle, Interact...)
  animations-movement.glb  <- KayKit pack: Animations/gltf/Rig_Medium/Rig_Medium_MovementBasic.glb (Jump, Walk...)
                           Only used for models that have no animations of their own.

Draco decoder (for compressed creature models):
  public/draco/            <- copied from node_modules/three/examples/jsm/libs/draco/gltf/

All asset packs are CC0 (free, commercial use OK, no credit needed).
Keep each file small (under ~3 MB) so phones load it quickly.
