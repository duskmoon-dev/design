// GENERATED FROM ORIGINAL DUSKMOON YAML — DO NOT EDIT
final class IconNode {
  const IconNode({required this.tag, required this.attrs});
  final String tag;
  final Map<String, Object> attrs;
}
final class IconVariant {
  const IconVariant({required this.style, required this.nodes, required this.svg});
  final Map<String, Object> style;
  final List<IconNode> nodes;
  final String svg;
}
final class IconDefinition {
  const IconDefinition({required this.id, required this.category, required this.labels, this.phase, required this.viewBox, required this.rtl, required this.status, required this.defaultVariant, required this.variants});
  final String id;
  final String category;
  final Map<String, String> labels;
  final String? phase;
  final List<double> viewBox;
  final String rtl;
  final String status;
  final String defaultVariant;
  final Map<String, IconVariant> variants;
}
final class IconReference {
  const IconReference({required this.target, required this.variant, this.direction = "none"});
  final String target;
  final String variant;
  final String direction;
}
