/* ================= item types ================= */
const AT = {2:'T-Shirt',8:'Hat',11:'Shirt',12:'Pants',17:'Head',18:'Face',19:'Gear',27:'Torso',28:'Right Arm',29:'Left Arm',30:'Left Leg',31:'Right Leg',41:'Hair',42:'Face Accessory',43:'Neck Accessory',44:'Shoulder Accessory',45:'Front Accessory',46:'Back Accessory',47:'Waist Accessory',48:'Climb Animation',50:'Fall Animation',51:'Idle Animation',52:'Jump Animation',53:'Run Animation',54:'Swim Animation',55:'Walk Animation',56:'Pose',61:'Emote',64:'T-Shirt (layered)',65:'Shirt (layered)',66:'Pants (layered)',67:'Jacket',68:'Sweater',69:'Shorts',70:'Left Shoe',71:'Right Shoe',72:'Dress / Skirt',76:'Eyebrows',77:'Eyelashes',78:'Mood Animation',79:'Dynamic Head'};
const GROUP = t => [8,41,42,43,44,45,46,47].includes(t) ? 0 : [2,11,12,64,65,66,67,68,69,70,71,72].includes(t) ? 1 : [17,18,27,28,29,30,31,76,77,79].includes(t) ? 2 : 3;
const BODYPART = [17,27,28,29,30,31,79];
const HD = {2:'GraphicTShirt',11:'Shirt',12:'Pants',17:'Head',18:'Face',27:'Torso',28:'RightArm',29:'LeftArm',30:'LeftLeg',31:'RightLeg',48:'ClimbAnimation',50:'FallAnimation',51:'IdleAnimation',52:'JumpAnimation',53:'RunAnimation',54:'SwimAnimation',55:'WalkAnimation',78:'MoodAnimation',79:'Head'};
const HDACC = {8:'HatAccessory',41:'HairAccessory',42:'FaceAccessory',43:'NeckAccessory',44:'ShouldersAccessory',45:'FrontAccessory',46:'BackAccessory',47:'WaistAccessory'};
const LAYER = {64:'TShirt',65:'Shirt',66:'Pants',67:'Jacket',68:'Sweater',69:'Shorts',70:'LeftShoe',71:'RightShoe',72:'DressSkirt',76:'Eyebrow',77:'Eyelash'};
const PARTS = [['headColor3','Head','HeadColor'],['torsoColor3','Torso','TorsoColor'],['leftArmColor3','Left arm','LeftArmColor'],['rightArmColor3','Right arm','RightArmColor'],['leftLegColor3','Left leg','LeftLegColor'],['rightLegColor3','Right leg','RightLegColor']];
const TYPES = {Avatar:'', Shoes:'Shoes', DynamicHead:'Head', Animation:'Animation'};

/* ================= blocky figure (SVG) ================= */
function figure(c = {}, type = 'R6'){
  const g = k => '#' + (c[k] || 'A3A2A5');
  const seg = type === 'R15' ? '<g stroke="rgba(0,0,0,.16)" stroke-width="1.5"><path d="M8 66h20M92 66h20M30 128h29M61 128h29M30 70h60"/></g>' : '';
  return `<svg class="fig" viewBox="0 0 120 162" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <rect data-p="rightArmColor3" x="8" y="38" width="20" height="56" rx="4" fill="${g('rightArmColor3')}"/>
    <rect data-p="leftArmColor3" x="92" y="38" width="20" height="56" rx="4" fill="${g('leftArmColor3')}"/>
    <rect data-p="rightLegColor3" x="30" y="96" width="29" height="62" rx="3" fill="${g('rightLegColor3')}"/>
    <rect data-p="leftLegColor3" x="61" y="96" width="29" height="62" rx="3" fill="${g('leftLegColor3')}"/>
    <rect data-p="torsoColor3" x="30" y="38" width="60" height="58" rx="4" fill="${g('torsoColor3')}"/>
    <rect data-p="headColor3" x="41" y="3" width="38" height="33" rx="10" fill="${g('headColor3')}"/>
    <ellipse cx="53" cy="16" rx="2.6" ry="4" fill="#1d1d1d"/><ellipse cx="67" cy="16" rx="2.6" ry="4" fill="#1d1d1d"/>
    <path d="M51 24q9 8 18 0" fill="none" stroke="#1d1d1d" stroke-width="2.6" stroke-linecap="round"/>${seg}</svg>`;
}
const PALS = [
  {headColor3:'F8D95B',torsoColor3:'3390EC',leftArmColor3:'F8D95B',rightArmColor3:'F8D95B',leftLegColor3:'A4BD47',rightLegColor3:'A4BD47'},
  {headColor3:'FFC9A0',torsoColor3:'FF5A64',leftArmColor3:'FFC9A0',rightArmColor3:'FFC9A0',leftLegColor3:'2A2F39',rightLegColor3:'2A2F39'},
  {headColor3:'CC8E69',torsoColor3:'FFC93C',leftArmColor3:'1B2A35',rightArmColor3:'1B2A35',leftLegColor3:'1B2A35',rightLegColor3:'1B2A35'},
  {headColor3:'EAB892',torsoColor3:'37D39B',leftArmColor3:'EAB892',rightArmColor3:'EAB892',leftLegColor3:'5F7BFF',rightLegColor3:'5F7BFF'}
];

let palI = 0;
if(!reduced) setInterval(() => {
  if(document.hidden || $('#welcome').classList.contains('hide')) return;
  palI = (palI + 1) % PALS.length;
  $$('#wFig rect[data-p]').forEach(r => r.setAttribute('fill', '#' + PALS[palI][r.dataset.p]));
}, 2600);
