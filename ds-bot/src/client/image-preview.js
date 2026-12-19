import { createElement as h, Fragment, useRef, useState } from 'react'
import { Dialog } from './ui/dialog.js'
import { CloseIcon } from './icons.js'
import { messagePopupRoot } from './popup-ownership.js'
import { t } from './i18n.js'

export function ImageLightbox({ popupRoot, src, alt, onClose }) {
  const closeButton = useRef(null)
  const [actual, setActual] = useState(false)
  const toggle = actual ? t('Fit to window') : t('Actual size')
  return h(Dialog, {
    variant: 'lightbox', portalTarget: popupRoot, label: alt || t('Image'), onClose,
    focusTrap: true, initialFocusRef: closeButton, className: 'bt-lightbox',
  },
  h('button', {
    ref: closeButton, type: 'button', className: 'bt-lightbox-close',
    'aria-label': t('Close'), title: t('Close'), onClick: onClose,
  }, h(CloseIcon)),
  h('figure', { className: 'bt-lightbox-fig' },
    h('div', { className: 'bt-lightbox-scroll' },
      h('button', {
        type: 'button', className: 'bt-lightbox-toggle', 'data-actual': actual || undefined,
        'aria-label': toggle, title: toggle, onClick: () => setActual(!actual),
      }, h('img', { className: 'bt-lightbox-img', src, alt }))),
    alt ? h('figcaption', { className: 'bt-lightbox-cap' }, alt) : null))
}

export function PreviewImage(props) {
  const [root, setRoot] = useState(null)
  return h(Fragment, null,
    h('button', {
      type: 'button', className: 'bt-image-open', title: t('View image'),
      'aria-label': props.alt || t('View image'),
      onClick: event => setRoot(messagePopupRoot(event.currentTarget)),
    }, h('img', props)),
    root && h(ImageLightbox, { popupRoot: root, src: props.src, alt: props.alt, onClose: () => setRoot(null) }))
}
