import { BuildObject, FloorObject, RoofObject, WallObject } from "./objects";
import { makeFootprint, footprintsOverlap } from "./utils";

class ObjectManager {
  private objects: BuildObject[] = [];

  public addObject(object: BuildObject): void {
    this.objects.push(object);
  }

  public removeObjectById(id: string): void {
    this.objects = this.objects.filter((object) => object.getId() !== id);
  }

  public getAllObjects(): BuildObject[] {
    return this.objects;
  }

  public getObjectById(id: string): BuildObject | null {
    return this.objects.find((object) => object.getId() === id) ?? null;
  }

  public getWalls(): WallObject[] {
    return this.objects.filter((object) => object instanceof WallObject) as WallObject[];
  }

  public getWallById(id: string): WallObject | null {
    const wall = this.objects.find(
      (object) => object.getId() === id && object instanceof WallObject
    );

    return (wall as WallObject) ?? null;
  }

  public getRoofs(): RoofObject[] {
    return this.objects.filter((object) => object instanceof RoofObject) as RoofObject[];
  }

  public getFloors(): FloorObject[] {
    return this.objects.filter((object) => object instanceof FloorObject) as FloorObject[];
  }
  
  public collidesWithAny(testObject: BuildObject): boolean {
    const testFootprint = testObject.getFootprint();

    for (const obj of this.objects) {
      if (obj.getId() === testObject.getId()) continue;
      if (!obj.isCollidable()) continue;

      if (testFootprint && obj.getFootprint()) {
        if (testObject.intersectsFootprint(obj)) {
          return true;
        }
      }
    }

    return false;
  }

  public clear(): void {
    this.objects = [];
  }
}

export const objectManager = new ObjectManager();
export default ObjectManager;
