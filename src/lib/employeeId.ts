/** Employee IDs look like BCEMP0001: "BCEMP" and at least four digits, no dash (R, 2026-12-31). The database accepts only this style. */
const PREFIX = "BCEMP";
export const employeeIdFor = (n: number) => `${PREFIX}${String(n).padStart(4, "0")}`;

/** The next ID after the highest one in use. */
export const nextEmployeeId = (ids: string[]) => employeeIdFor(Math.max(0, ...ids.map((id) => Number(id.match(/^BCEMP(\d+)$/)?.[1] ?? 0))) + 1);

/** The ID someone typed: BCEMP0001, bcemp 1 and 0001 all mean the same person. Undefined when it is not an ID. */
export function typedEmployeeId(text: string) {
  const digits = text.trim().match(/^(?:bcemp[\s-]*)?(\d+)$/i)?.[1];
  return digits ? employeeIdFor(Number(digits)) : undefined;
}
