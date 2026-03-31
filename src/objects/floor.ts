import BuildObject, { BuildObjectData } from "./object";

export interface FloorData extends BuildObjectData {
  width: number;
  depth: number;
  thickness: number;
  material: string;
}

class FloorObject extends BuildObject {
  private thickness: number;
  private material: string;

  constructor(data: FloorData) {
    super({
      id: data.id,
      type: "floor",
      x: data.x,
      y: data.y,
      z: data.z,
      rotationX: data.rotationX,
      rotationY: data.rotationY,
      rotationZ: data.rotationZ
    });

    this.width = data.width;
    this.depth = data.depth;
    this.thickness = data.thickness;
    this.material = data.material;
  }

  public getWidth(): number {
    return this.width;
  }

  public setWidth(value: number): void {
    this.width = value;
  }

  public getDepth(): number {
    return this.depth;
  }

  public setDepth(value: number): void {
    this.depth = value;
  }

  public getThickness(): number {
    return this.thickness;
  }

  public setThickness(value: number): void {
    this.thickness = value;
  }

  public getMaterial(): string {
    return this.material;
  }

  public setMaterial(value: string): void {
    this.material = value;
  }

  public toJSON(): Record<string, unknown> {
    return {
      id: this.getId(),
      type: this.getType(),
      x: this.getX(),
      y: this.getY(),
      z: this.getZ(),
      rotationX: this.getRotationX(),
      rotationY: this.getRotationY(),
      rotationZ: this.getRotationZ(),
      width: this.width,
      depth: this.depth,
      thickness: this.thickness,
      material: this.material
    };
  }
}

export default FloorObject;