declare module "smiles-drawer" {
  const SmilesDrawer: Record<string, unknown>;
  export default SmilesDrawer;
}

declare module "3dmol" {
  export function createViewer(
    element: HTMLElement,
    config?: Record<string, unknown>
  ): Record<string, unknown>;
}
