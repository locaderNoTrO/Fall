import castle from './castle.js';
import desert from './desert.js';
import factory from './factory.js';
import zombie from './zombie.js';
import arena from './arena.js';

export const MAPS = [
  { id: 'castle', name: 'فرار از قلعه', desc: 'از دیوارها بالا برو، دروازه رو باز کن و از قلعه فرار کن', icon: '🏰', def: castle },
  { id: 'desert', name: 'صخره‌های صحرا', desc: 'از لبه‌ها بالا برو، سنگ هل بده و با سکوی چوبی از دره رد شو', icon: '🏜️', def: desert },
  { id: 'factory', name: 'کارخانه‌ی زغال', desc: 'زغال رو با فرقون ببر تو کوره، بعد از پل در حال ریزش رد شو', icon: '🏭', def: factory },
  { id: 'zombie', name: 'صخره‌ی زامبی‌ها', desc: 'زامبی‌ها رو با دو دست بلند کن و بنداز ته دره (۲۰ تا)', icon: '🧟', def: zombie },
  { id: 'arena', name: 'نبرد روی صخره', desc: 'ربات‌ها رو از صخره پرت کن پایین، قبل از اینکه تو رو بندازن', icon: '🤼', def: arena, tag: 'نبرد' },
];
