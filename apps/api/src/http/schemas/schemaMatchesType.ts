type Flattened<T> = T extends object ? { -readonly [Key in keyof T]: Flattened<T[Key]> } : T;
type Identical<Left, Right> =
  (<Probe>() => Probe extends Left ? 1 : 2) extends <Probe>() => Probe extends Right ? 1 : 2 ? true : false;

// Mutual assignability alone lets { a?: string } and { a?: string; b?: number } through; identity on the flattened shapes does not.
export type MutuallyAssignable<Left, Right> = Identical<Flattened<Left>, Flattened<Right>>;
export type AssertTrue<Condition extends true> = Condition;

// FromSchema yields mutable arrays; a shared type may keep its arrays readonly, which says nothing about the JSON shape.
export type WithMutableArrays<T> = T extends readonly (infer Item)[]
  ? WithMutableArrays<Item>[]
  : T extends object
    ? { [Key in keyof T]: WithMutableArrays<T[Key]> }
    : T;
