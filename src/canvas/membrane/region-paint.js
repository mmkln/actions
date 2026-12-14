const spectrum=[
  [0,'#604999'],[.052,'#0eb4dc'],[.074,'#a6ffff'],[.084,'#14d0f0'],[.123,'#193560'],
  [.185,'#3172cd'],[.193,'#a2ecff'],[.201,'#2885ef'],[.26,'#462d84'],[.32,'#25bdc7'],
  [.335,'#83fff2'],[.37,'#126462'],[.42,'#8147d6'],[.457,'#223159'],
  [.505,'#2cbfc7'],[.53,'#79ffff'],[.565,'#1da5d3'],[.62,'#2859bf'],[.69,'#212259'],
  [.76,'#452668'],[.79,'#b389ff'],[.798,'#96cfff'],[.82,'#4056c9'],[.87,'#191e48'],
  [.923,'#854feb'],[.938,'#d7caff'],[.946,'#6c4cea'],[1,'#604999']
];
const daylightSpectrum=[
  [0,'#8796ff'],[.065,'#38d8f6'],[.108,'#bcf9ff'],[.145,'#29bded'],
  [.25,'#4279f8'],[.32,'#60e8df'],[.402,'#936ff4'],[.48,'#45bde8'],
  [.55,'#1cd9e5'],[.6,'#a5f8ff'],[.65,'#538cfa'],[.72,'#b586f9'],
  [.766,'#fefaff'],[.815,'#6789ff'],[.875,'#8485f5'],[.936,'#c28aff'],[1,'#8796ff']
];

export function drawMembrane(context, island, light, scale, highlighted) {
  const { bounds, renderPath } = island;
  const gradient = context.createConicGradient(
    0, (bounds.minX + bounds.maxX) / 2, (bounds.minY + bounds.maxY) / 2,
  );
  for (const [t, color] of light ? daylightSpectrum : spectrum) gradient.addColorStop(t, color);
  context.save();
  context.lineJoin = 'round';
  context.strokeStyle = gradient;
  function stroke(width, alpha) {
    context.lineWidth = width / scale;
    context.globalAlpha = alpha;
    context.stroke(renderPath);
  }
  if (light) {
    context.strokeStyle = '#416cb1';
    context.translate(0, 3 / scale);
    stroke(30, .016);
    stroke(17, .025);
    stroke(9, .04);
    context.translate(0, -3 / scale);
    context.strokeStyle = gradient;
    stroke(highlighted ? 2.5 : 1.35, .92);
  } else {
    stroke(7, .04);
    stroke(highlighted ? 2 : 1.08, 1);
    context.globalCompositeOperation = 'lighter';
    stroke(1.08, .72);
  }
  context.clip(renderPath);
  const bands = light
    ? [[55, .04], [30, .065], [15, .085], [7, .14]]
    : [[44, .015], [26, .031], [16, .056], [9, .094], [5, .18]];
  for (const [width, alpha] of bands) stroke(width, alpha);
  context.restore();
}
