import * as THREE from "three";
import type { Builder } from "./builder";

/** One InstancedMesh per model, built on first use. Rewritten each frame or on demand. */
export class InstancePool {
  private readonly meshes = new Map<string, THREE.InstancedMesh>();
  private readonly counts = new Map<string, number>();
  constructor(
    private readonly parent: THREE.Object3D,
    private readonly material: THREE.Material,
    private readonly make: (id: string) => Builder,
    private readonly startSize: number,
  ) {}

  begin(): void {
    for (const k of this.meshes.keys()) this.counts.set(k, 0);
  }

  private grow(id: string, size: number): THREE.InstancedMesh {
    const old = this.meshes.get(id);
    const geo = old?.geometry ?? this.make(id).build();
    const mesh = new THREE.InstancedMesh(geo, this.material, size);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(size * 3).fill(1), 3);
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = true;
    if (old) {
      mesh.instanceMatrix.array.set(old.instanceMatrix.array);
      mesh.instanceColor.array.set(old.instanceColor!.array);
      this.parent.remove(old);
      old.dispose();
    }
    this.parent.add(mesh);
    this.meshes.set(id, mesh);
    return mesh;
  }

  push(
    id: string,
    matrix: ArrayLike<number>,
    offset: number,
    r: number,
    g: number,
    b: number,
  ): void {
    const n = this.counts.get(id) ?? 0;
    let mesh = this.meshes.get(id);
    if (!mesh || n >= mesh.instanceMatrix.count)
      mesh = this.grow(id, mesh ? mesh.instanceMatrix.count * 2 : this.startSize);
    const m = mesh.instanceMatrix.array;
    for (let i = 0; i < 16; i++) m[n * 16 + i] = matrix[offset + i];
    const c = mesh.instanceColor!.array;
    c[n * 3] = r;
    c[n * 3 + 1] = g;
    c[n * 3 + 2] = b;
    this.counts.set(id, n + 1);
  }

  end(): void {
    for (const [id, mesh] of this.meshes) {
      const n = this.counts.get(id) ?? 0;
      mesh.count = n;
      mesh.visible = n > 0;
      if (!n) continue;
      for (const [a, size] of [
        [mesh.instanceMatrix, 16],
        [mesh.instanceColor!, 3],
      ] as const) {
        a.clearUpdateRanges();
        a.addUpdateRange(0, n * size);
        a.needsUpdate = true;
      }
    }
  }
}
