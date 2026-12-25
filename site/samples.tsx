import type { ReactNode } from 'react'

export interface Sample {
  id: string
  label: string
  content: ReactNode
  /** How the content reads inside the generated snippet. */
  code: string
}

export const POST =
  'We rebuilt the editor from the ground up this month. Pages open faster, comments stay attached to the text they refer to, and you can now share a draft with people outside your team before it is published. The old editor stays available until March, so nothing you are working on today will change unless you switch.'

export const SAMPLES: Sample[] = [
  { id: 'post', label: 'Paragraph', content: POST, code: '{post.body}' },
  {
    id: 'breaks',
    label: 'Line breaks',
    content:
      'Moving day checklist:\nReturn the parking permit\nRead the electricity meter and send a photo to the landlord before noon\nLeave both sets of keys with Ana on the second floor',
    code: '{comment.text}',
  },
  {
    id: 'emoji',
    label: 'Emoji',
    content:
      'Family weekend in Đà Nẵng 👨‍👩‍👧‍👦🇻🇳 Sunrise on the beach 🌅, bánh xèo for lunch 🥞, then the cable car up to the hills 🚡. The kids slept the whole way home 😴 and we are already planning the next one 👩🏽‍💻📅.',
    code: '{caption}',
  },
  {
    id: 'links',
    label: 'Links and bold',
    content: (
      <>
        <strong>Release 2.4</strong> is out. <a href="#compare">@ana</a> fixed the export that
        failed on large files, and <a href="#compare">@minh</a> made search results load as you
        type. Read the <a href="#compare">upgrade notes</a> first if you host it yourself, because
        the <strong>database migration</strong> can take a few minutes on older servers.
      </>
    ),
    code: '<strong>Release 2.4</strong> is out. <a href="/ana">@ana</a> fixed…',
  },
]
