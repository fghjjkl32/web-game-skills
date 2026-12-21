// UI strings. English and Korean. Korean particles after {placeholders} are written as 을(를), 이(가)
// and resolved by format() from the korean-ui-copy skill at render time.
import { format } from './vendor/josa.js';

const STRINGS = {
  en: {
    title: 'Timber Camp',
    start: 'Start', continue: 'Continue', newGame: 'New game', tutorial: 'Tutorial', langSwitch: '한국어',
    bank: 'Log pile', pack: 'Backpack', reward: 'Reward', goalDone: 'Goal complete',
    'goal.chop': 'Chop down a tree',
    'goal.deliver': 'Bring 10 logs to the log pile',
    'goal.axe': 'Upgrade the axe',
    'goal.pack': 'Upgrade the backpack',
    'goal.gate': 'Build the gate',
    'goal.cabin': 'Build the cabin',
    'goal.free': 'Keep chopping and upgrading',
    'name.tree': 'Tree', 'desc.tree': 'Drops 2 logs when it falls and grows back later.', 'do.tree': 'Click it or press Space next to it to chop.',
    'name.pile': 'Log pile', 'desc.pile': 'Logs dropped here can be spent.', 'do.pile': 'Walk onto it to drop the logs in your backpack.',
    'name.bench': 'Workbench', 'desc.bench': 'Upgrades your axe and backpack with logs.', 'do.bench': 'Click it or press E next to it to open.',
    'name.gate': 'Gate site', 'desc.gate': 'A gate here opens the forest behind the fence.', 'do.gate': 'Click it or press E next to it to build.',
    'name.plot': 'Cabin plot', 'desc.plot': 'An empty plot where a cabin can be built.', 'do.plot': 'Click it or press E next to it to build.',
    'name.axe': 'Axe', 'name.pack': 'Backpack', 'name.cabin': 'Cabin', 'name.door': 'Gate',
    'up.axe': 'A tree falls in {b} swings instead of {a}.',
    'up.pack': 'Carries {b} logs instead of {a}.',
    level: 'Level {n}', max: 'Max level', upgrade: 'Upgrade', build: 'Build', close: 'Close',
    short: '{n} more logs needed', cost: '{n} logs',
    full: 'Backpack full', need: '{n} logs needed',
    upgraded: '{item} upgraded.', built: '{name} built.',
    'tut.move': 'Walk with WASD or the arrow keys.', 'hint.move': 'Walk to the marked tree.',
    'tut.chop': 'Press Space or click the tree to swing the axe.', 'hint.chop': 'Chop down the marked tree.',
    'tut.deliver': 'Logs go into your backpack. Drop them on the log pile at camp.', 'hint.deliver': 'Walk onto the log pile.',
    'tut.bench': 'Spend logs at the workbench to upgrade your tools.', 'hint.bench': 'Open the workbench and upgrade the axe.',
    ok: 'OK', skip: 'Skip tutorial', or: 'or',
    'final.title': 'The cabin is built.', 'final.stats': 'Time {t}, logs gathered {n}', keepPlaying: 'Keep playing',
  },
  ko: {
    title: '통나무 캠프',
    start: '시작하기', continue: '이어하기', newGame: '새로 시작하기', tutorial: '튜토리얼', langSwitch: 'English',
    bank: '통나무 더미', pack: '배낭', reward: '보상', goalDone: '목표 달성',
    'goal.chop': '나무 한 그루 베기',
    'goal.deliver': '통나무 10개 옮기기',
    'goal.axe': '도끼 강화하기',
    'goal.pack': '배낭 강화하기',
    'goal.gate': '문 짓기',
    'goal.cabin': '오두막 짓기',
    'goal.free': '나무 베기와 강화 계속하기',
    'name.tree': '나무', 'desc.tree': '쓰러지면 통나무 2개가 나오고, 시간이 지나면 다시 자랍니다.', 'do.tree': '클릭하거나 옆에서 Space를 누르면 도끼질합니다.',
    'name.pile': '통나무 더미', 'desc.pile': '여기에 내려놓은 통나무를 쓸 수 있습니다.', 'do.pile': '위로 걸어가면 배낭의 통나무를 내려놓습니다.',
    'name.bench': '작업대', 'desc.bench': '통나무로 도끼와 배낭을 강화합니다.', 'do.bench': '클릭하거나 옆에서 E를 누르면 열립니다.',
    'name.gate': '문 자리', 'desc.gate': '문을 지으면 울타리 너머 숲으로 갈 수 있습니다.', 'do.gate': '클릭하거나 옆에서 E를 누르면 짓습니다.',
    'name.plot': '오두막 터', 'desc.plot': '오두막을 지을 수 있는 빈 땅입니다.', 'do.plot': '클릭하거나 옆에서 E를 누르면 짓습니다.',
    'name.axe': '도끼', 'name.pack': '배낭', 'name.cabin': '오두막', 'name.door': '문',
    'up.axe': '나무가 {a}번이 아니라 {b}번 만에 쓰러집니다.',
    'up.pack': '통나무를 {a}개가 아니라 {b}개까지 담습니다.',
    level: '레벨 {n}', max: '최대 레벨', upgrade: '강화하기', build: '짓기', close: '닫기',
    short: '통나무 {n}개 부족', cost: '통나무 {n}개',
    full: '배낭 가득 참', need: '통나무 {n}개 필요',
    upgraded: '{item}을(를) 강화했습니다.', built: '{name}이(가) 완성되었습니다.',
    'tut.move': 'WASD나 방향키로 걷습니다.', 'hint.move': '표시된 나무까지 걸어가 봅시다.',
    'tut.chop': 'Space를 누르거나 나무를 클릭하면 도끼질합니다.', 'hint.chop': '표시된 나무를 베어 봅시다.',
    'tut.deliver': '통나무는 배낭에 담깁니다. 캠프의 통나무 더미에 내려놓습니다.', 'hint.deliver': '통나무 더미 위로 걸어가 봅시다.',
    'tut.bench': '작업대에서 통나무를 써서 도구를 강화합니다.', 'hint.bench': '작업대를 열고 도끼를 강화해 봅시다.',
    ok: '확인', skip: '튜토리얼 건너뛰기', or: '또는',
    'final.title': '오두막이 완성되었습니다.', 'final.stats': '걸린 시간 {t}, 모은 통나무 {n}개', keepPlaying: '계속하기',
  },
};

const KEY = 'timber-camp:lang';
const fromUrl = new URLSearchParams(location.search).get('lang');
let lang = (fromUrl in STRINGS && fromUrl) || localStorage.getItem(KEY) || (navigator.language.startsWith('ko') ? 'ko' : 'en');
if (!(lang in STRINGS)) lang = 'en';

export const getLang = () => lang;
export function setLang(next) {
  lang = next in STRINGS ? next : 'en';
  localStorage.setItem(KEY, lang);
  document.documentElement.lang = lang;
}
document.documentElement.lang = lang;

/** Translate a key and fill {placeholders}; Korean particles after a placeholder are chosen by josa.format. */
export function t(key, values = {}) {
  const s = STRINGS[lang][key] ?? STRINGS.en[key] ?? key;
  return format(s, values);
}
