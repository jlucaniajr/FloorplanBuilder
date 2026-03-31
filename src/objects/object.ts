export type ObjectType = "wall" | "roof" | "floor";

export interface Footprint {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface BuildObjectData {
  id: string;
  type: ObjectType;
  x: number;
  y: number;
  z: number;
  rotationX: number;
  rotationY: number;
  rotationZ: number;
  width?: number;
  height?: number;
  depth?: number;
  collidable?: boolean;
}

abstract class BuildObject {
  protected id: string;
  protected type: ObjectType;

  protected x: number;
  protected y: number;
  protected z: number;

  protected rotationX: number;
  protected rotationY: number;
  protected rotationZ: number;

  protected width: number;
  protected height: number;
  protected depth: number;

  protected collidable: boolean;

  constructor(data: BuildObjectData) {
    this.id = data.id;
    this.type = data.type;

    this.x = data.x;
    this.y = data.y;
    this.z = data.z;

    this.rotationX = data.rotationX;
    this.rotationY = data.rotationY;
    this.rotationZ = data.rotationZ;

    this.width = data.width ?? 1;
    this.height = data.height ?? 1;
    this.depth = data.depth ?? 1;

    this.collidable = data.collidable ?? true;
  }

  public getId(): string {
    return this.id;
  }

  public getType(): ObjectType {
    return this.type;
  }

  public getX(): number {
    return this.x;
  }

  public getY(): number {
    return this.y;
  }

  public getZ(): number {
    return this.z;
  }

  public setX(value: number): void {
    this.x = value;
  }

  public setY(value: number): void {
    this.y = value;
  }

  public setZ(value: number): void {
    this.z = value;
  }

  public setPosition(x: number, y: number, z: number): void {
    this.x = x;
    this.y = y;
    this.z = z;
  }

  public getRotationX(): number {
    return this.rotationX;
  }

  public getRotationY(): number {
    return this.rotationY;
  }

  public getRotationZ(): number {
    return this.rotationZ;
  }

  public setRotationX(value: number): void {
    this.rotationX = value;
  }

  public setRotationY(value: number): void {
    this.rotationY = value;
  }

  public setRotationZ(value: number): void {
    this.rotationZ = value;
  }

  public setRotation(rx: number, ry: number, rz: number): void {
    this.rotationX = rx;
    this.rotationY = ry;
    this.rotationZ = rz;
  }

  public getWidth(): number {
    return this.width;
  }

  public getHeight(): number {
    return this.height;
  }

  public getDepth(): number {
    return this.depth;
  }

  public setWidth(value: number): void {
    this.width = value;
  }

  public setHeight(value: number): void {
    this.height = value;
  }

  public setDepth(value: number): void {
    this.depth = value;
  }

  public setSize(width: number, height: number, depth: number): void {
    this.width = width;
    this.height = height;
    this.depth = depth;
  }

  public isCollidable(): boolean {
    return this.collidable;
  }

  public setCollidable(value: boolean): void {
    this.collidable = value;
  }

  public getFootprint(): Footprint {
    const halfWidth = this.width / 2;
    const halfDepth = this.depth / 2;

    return {
      minX: this.x - halfWidth,
      maxX: this.x + halfWidth,
      minZ: this.z - halfDepth,
      maxZ: this.z + halfDepth,
    };
  }

  public intersectsFootprint(other: BuildObject): boolean {
    const a = this.getFootprint();
    const b = other.getFootprint();

    return !(
      a.maxX <= b.minX ||
      a.minX >= b.maxX ||
      a.maxZ <= b.minZ ||
      a.minZ >= b.maxZ
    );
  }

  public abstract toJSON(): Record<string, unknown>;
}

export default BuildObject;