import BuildObject, { BuildObjectData } from "./object";

export interface WallData extends BuildObjectData {
  length: number;
  thickness: number;
  height: number;
  material: string;
}

class WallObject extends BuildObject {
  private length: number;
  private thickness: number;
  private material: string;

  constructor(data: WallData) {
    super({
      id: data.id,
      type: "wall",
      x: data.x,
      y: data.y,
      z: data.z,
      rotationX: data.rotationX,
      rotationY: data.rotationY,
      rotationZ: data.rotationZ
    });

    this.length = data.length;
    this.thickness = data.thickness;
    this.height = data.height;
    this.material = data.material;
  }

  public getLength(): number {
    return this.length;
  }

  public setLength(value: number): void {
    this.length = value;
  }

  public getThickness(): number {
    return this.thickness;
  }

  public setThickness(value: number): void {
    this.thickness = value;
  }

  public getHeight(): number {
    return this.height;
  }

  public setHeight(value: number): void {
    this.height = value;
  }

  public getMaterial(): string {
    return this.material;
  }

  public setMaterial(value: string): void {
    this.material = value;
  }

  public getLeftEdge(): number {
    return this.getX();
  }

  public getRightEdge(): number {
    return this.getX() + this.length;
  }

  public getBackEdge(): number {
    return this.getZ();
  }

  public getFrontEdge(): number {
    return this.getZ() + this.thickness;
  }

  public resizeFromLeft(newX: number, minSize: number): void {
    const rightEdge = this.getRightEdge();
    const clampedX = Math.min(newX, rightEdge - minSize);

    this.setX(clampedX);
    this.length = rightEdge - clampedX;
  }

  public resizeFromRight(newRightX: number, minSize: number): void {
    this.length = Math.max(minSize, newRightX - this.getX());
  }

  public resizeFromBack(newZ: number, minSize: number): void {
    const frontEdge = this.getFrontEdge();
    const clampedZ = Math.min(newZ, frontEdge - minSize);

    this.setZ(clampedZ);
    this.thickness = frontEdge - clampedZ;
  }

  public resizeFromFront(newFrontZ: number, minSize: number): void {
    this.thickness = Math.max(minSize, newFrontZ - this.getZ());
  }

  public toJSON(): Record<string, unknown> {
  return {
    id: this.id,
    type: this.type,
    x: this.x,
    y: this.y,
    z: this.z,
    rotationX: this.rotationX,
    rotationY: this.rotationY,
    rotationZ: this.rotationZ,
    width: this.width,
    height: this.height,
    depth: this.depth,
    collidable: this.collidable
  };
}
}

export default WallObject;