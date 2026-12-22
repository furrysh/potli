// Tests read every language's words straight away, as if each language had been chosen once.
import {LANGS, loadLanguage} from './i18n';

await Promise.all(LANGS.map(l => loadLanguage(l.code)));
