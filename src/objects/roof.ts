import BuildObject, { BuildObjectData } from "./object";

export interface RoofData extends BuildObjectData {
  width: number;
  depth: number;
  height: number;
  pitch: number;
  material: string;
}

class RoofObject extends BuildObject {
  private pitch: number;
  private material: string;

  constructor(data: RoofData) {
    super({
      id: data.id,
      type: "roof",
      x: data.x,
      y: data.y,
      z: data.z,
      rotationX: data.rotationX,
      rotationY: data.rotationY,
      rotationZ: data.rotationZ
    });

    this.width = data.width;
    this.depth = data.depth;
    this.height = data.height;
    this.pitch = data.pitch;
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

  public getHeight(): number {
    return this.height;
  }

  public setHeight(value: number): void {
    this.height = value;
  }

  public getPitch(): number {
    return this.pitch;
  }

  public setPitch(value: number): void {
    this.pitch = value;
  }

  public getMaterial(): number | string {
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
      height: this.height,
      pitch: this.pitch,
      material: this.material
    };
  }
}

export default RoofObject;