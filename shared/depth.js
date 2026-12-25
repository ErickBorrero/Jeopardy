import { InstancedMesh, Mesh, MeshBasicMaterial } from 'three';

// Less work for the TV computer, and the very same picture. First it only works out how far away the walls are, and
// then it colors in what you can see. Without this it also works out the light and shadows of every wall that's hidden
// behind another one, and paints over it. (The graphics chips in phones do this by themselves.)
// walls: meshes that hide a lot. They can't have holes or be see-through. Call this once they're in place.
export default function depthFirst(scene, walls) {
  // Just behind the real one, so a wall never hides itself.
  const material = new MeshBasicMaterial({ colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  walls.forEach((wall) => {
    const twin = wall.isInstancedMesh ? new InstancedMesh(wall.geometry, material, wall.count) : new Mesh(wall.geometry, material);
    if (wall.isInstancedMesh) twin.instanceMatrix = wall.instanceMatrix; // the same places, also when the walls move
    twin.frustumCulled = wall.frustumCulled;
    twin.renderOrder = -2; // before everything else, the sky too
    scene.add(twin);
  });
}
