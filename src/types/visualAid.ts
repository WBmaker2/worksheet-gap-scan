export interface FractionBarItem {
  label: string;
  denominator: number;
  shadedCount: number;
  colorRole: 'primary' | 'secondary' | 'result';
}

export interface FractionBarVisualAid {
  kind: 'fraction_bar';
  title: string;
  caption: string;
  bars: FractionBarItem[];
}

export interface NumberLinePoint {
  value: number;
  label: string;
  highlight?: boolean;
}

export interface NumberLineJump {
  from: number;
  to: number;
  label: string;
}

export interface NumberLineVisualAid {
  kind: 'number_line';
  title: string;
  caption: string;
  min: number;
  max: number;
  step: number;
  points: NumberLinePoint[];
  jumps?: NumberLineJump[];
}

export interface FlowDiagramNode {
  id: string;
  label: string;
  subLabel?: string;
  tone?: 'neutral' | 'warn' | 'ok';
}

export interface FlowDiagramEdge {
  from: string;
  to: string;
  label?: string;
}

export interface FlowDiagramVisualAid {
  kind: 'flow_diagram';
  title: string;
  caption: string;
  nodes: FlowDiagramNode[];
  edges: FlowDiagramEdge[];
}

export interface ConceptTableVisualAid {
  kind: 'concept_table';
  title: string;
  caption: string;
  headers: string[];
  rows: string[][];
}

export type VisualAidSpec =
  | FractionBarVisualAid
  | NumberLineVisualAid
  | FlowDiagramVisualAid
  | ConceptTableVisualAid;
