/**
 * Контакт для кнопки «Обсудить пилот» на лендинге.
 * Заполните одно из полей: telegram — имя без @, email — адрес.
 * Пока оба пустые, кнопка не показывается.
 */
export const CONTACT = {
  telegram: "",
  email: "",
};

export const contactHref = () =>
  CONTACT.telegram ? `https://t.me/${CONTACT.telegram}` : CONTACT.email ? `mailto:${CONTACT.email}` : null;
