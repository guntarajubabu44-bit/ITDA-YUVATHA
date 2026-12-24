import { useState } from 'react'
import { Button } from './Button.jsx'
import { Drawer } from './Drawer.jsx'

function DrawerExample({ side = 'right' }) {
  const [open, setOpen] = useState(true)

  return (
    <>
      <Button onClick={() => setOpen(true)}>Open filters</Button>
      <Drawer onClose={() => setOpen(false)} open={open} side={side} title="Filter applications">
        <p className="text-text-secondary">Narrow the list by ITDA, status and date.</p>
        <div className="mt-6">
          <Button onClick={() => setOpen(false)}>Apply filters</Button>
        </div>
      </Drawer>
    </>
  )
}

export default {
  title: 'Overlays/Drawer',
  component: Drawer,
  parameters: {
    docs: {
      description: {
        component:
          'A Dialog that slides in from the side. Same keyboard behaviour as Dialog: focus is trapped, Escape closes it, and focus returns to the trigger.',
      },
      story: { inline: false, iframeHeight: 420 },
    },
  },
}

export const Right = { render: () => <DrawerExample /> }
export const Left = { render: () => <DrawerExample side="left" /> }
