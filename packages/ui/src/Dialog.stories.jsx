import { useState } from 'react'
import { Button } from './Button.jsx'
import { Combobox } from './Combobox.jsx'
import { Dialog } from './Dialog.jsx'

function DialogExample({ defaultOpen = true, withForm = false }) {
  const [open, setOpen] = useState(defaultOpen)

  return (
    <>
      <Button onClick={() => setOpen(true)}>Open details</Button>
      <Dialog onClose={() => setOpen(false)} open={open} title="Application details">
        {withForm ? (
          <div className="grid gap-4">
            <Combobox
              label="Forward to ITDA"
              options={[
                { value: 'paderu', label: 'Paderu' },
                { value: 'rampachodavaram', label: 'Rampachodavaram' },
              ]}
            />
            <p className="text-sm text-text-secondary">
              Escape in the open list closes only the list.
            </p>
          </div>
        ) : (
          <p>Review the student profile and verified documents.</p>
        )}
        <div className="mt-6 flex justify-end gap-2">
          <Button onClick={() => setOpen(false)} variant="secondary">
            Cancel
          </Button>
          <Button onClick={() => setOpen(false)}>Done</Button>
        </div>
      </Dialog>
    </>
  )
}

export default {
  title: 'Overlays/Dialog',
  component: Dialog,
  parameters: {
    docs: {
      description: {
        component:
          'Modal dialog. Focus moves into it on open, Tab and Shift+Tab stay inside, Escape or the backdrop closes it, and focus returns to the control that opened it.',
      },
      story: { inline: false, iframeHeight: 420 },
    },
  },
}

export const Open = { render: () => <DialogExample /> }
export const WithCombobox = { render: () => <DialogExample withForm /> }
export const Closed = { render: () => <DialogExample defaultOpen={false} /> }
