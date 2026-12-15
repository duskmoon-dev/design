// GENERATED FROM ORIGINAL DUSKMOON YAML — DO NOT EDIT
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct IconNode { pub tag: &'static str, pub attrs: &'static [(&'static str, &'static str)] }
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct IconVariant { pub name: &'static str, pub style: &'static [(&'static str, &'static str)], pub nodes: &'static [IconNode], pub svg: &'static str }
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct IconDefinition { pub id: &'static str, pub view_box: [f64; 4], pub rtl: bool, pub status: &'static str, pub default_variant: &'static str, pub variants: &'static [IconVariant] }
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct IconAlias { pub name: &'static str, pub target: &'static str, pub variant: &'static str, pub direction: &'static str }
