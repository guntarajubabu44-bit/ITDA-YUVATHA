import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Badge } from '../src/Badge.jsx'
import { Button } from '../src/Button.jsx'
import { Card } from '../src/Card.jsx'
import { Combobox } from '../src/Combobox.jsx'
import { CommandPalette } from '../src/CommandPalette.jsx'
import { DatePicker } from '../src/DatePicker.jsx'
import { Dialog } from '../src/Dialog.jsx'
import { Drawer } from '../src/Drawer.jsx'
import { EmptyState } from '../src/EmptyState.jsx'
import { FileDropzone } from '../src/FileDropzone.jsx'
import { Input } from '../src/Input.jsx'
import { LanguageSwitcher } from '../src/LanguageSwitcher.jsx'
import { PageHeader } from '../src/PageHeader.jsx'
import { Select } from '../src/Select.jsx'
import { Skeleton } from '../src/Skeleton.jsx'
import { StatusPill } from '../src/StatusPill.jsx'
import { Stepper } from '../src/Stepper.jsx'
import { Table } from '../src/Table.jsx'
import { Tabs } from '../src/Tabs.jsx'
import { Timeline } from '../src/Timeline.jsx'
import { Toast } from '../src/Toast.jsx'
import { Tooltip } from '../src/Tooltip.jsx'

const districts = [
  { value: 'alluri', label: 'Alluri Sitharama Raju' },
  { value: 'parvathipuram', label: 'Parvathipuram Manyam' },
]

async function expectStaticContentDoesNotTakeFocus(content) {
  const user = userEvent.setup()
  render(
    <>
      <button type="button">Before</button>
      {content}
      <button type="button">After</button>
    </>,
  )

  await user.tab()
  expect(screen.getByRole('button', { name: 'Before' })).toHaveFocus()
  await user.tab()
  expect(screen.getByRole('button', { name: 'After' })).toHaveFocus()
}

describe('keyboard interaction and focus behavior', () => {
  it('activates Button with Enter', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn()
    render(<Button onClick={onClick}>Save</Button>)

    await user.tab()
    await user.keyboard('{Enter}')

    expect(onClick).toHaveBeenCalledOnce()
  })

  it('supports typing in Input after tab focus', async () => {
    const user = userEvent.setup()
    render(<Input label="Student name" />)

    await user.tab()
    await user.keyboard('Asha')

    expect(screen.getByRole('textbox', { name: 'Student name' })).toHaveValue('Asha')
  })

  it('keeps Select keyboard focus and responds to arrow keys', async () => {
    const user = userEvent.setup()
    render(<Select label="District" options={districts} />)

    await user.tab()
    await user.keyboard('{ArrowDown}')

    expect(screen.getByRole('combobox', { name: 'District' })).toHaveFocus()
  })

  it('chooses a Combobox option with ArrowDown and Enter', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Combobox label="District" onChange={onChange} options={districts} />)

    await user.tab()
    await user.keyboard('{ArrowDown}{Enter}')

    expect(onChange).toHaveBeenCalledWith('alluri')
    expect(screen.getByRole('combobox', { name: 'District' })).toHaveValue('Alluri Sitharama Raju')
  })

  it('allows keyboard focus on DatePicker', async () => {
    const user = userEvent.setup()
    render(<DatePicker label="Date of birth" />)

    await user.tab()

    expect(screen.getByLabelText('Date of birth')).toHaveFocus()
  })

  it('reaches FileDropzone file and camera buttons with Tab, keeping the file picker free of capture', async () => {
    const user = userEvent.setup()
    render(<FileDropzone accept="image/jpeg" capture="environment" label="Add document" />)

    await user.tab()
    expect(screen.getByRole('button', { name: 'Add document' })).toHaveFocus()
    await user.tab()
    expect(screen.getByRole('button', { name: 'Take photo' })).toHaveFocus()

    expect(screen.getByLabelText('Add document')).not.toHaveAttribute('capture')
    expect(screen.getByLabelText('Take photo')).toHaveAttribute('capture', 'environment')
  })

  it('selects a photo through the FileDropzone camera input', async () => {
    const user = userEvent.setup()
    const onFilesSelected = vi.fn()
    const photo = new File(['jpeg'], 'certificate.jpg', { type: 'image/jpeg' })
    render(
      <FileDropzone
        accept="image/jpeg"
        capture="environment"
        label="Add document"
        onFilesSelected={onFilesSelected}
      />,
    )

    await user.upload(screen.getByLabelText('Take photo'), photo)

    expect(onFilesSelected).toHaveBeenCalledWith([photo])
  })

  it('activates FileDropzone Retry from the keyboard', async () => {
    const user = userEvent.setup()
    const onRetry = vi.fn()
    render(
      <FileDropzone error="Upload failed" label="Add document" onRetry={onRetry} progress={50} />,
    )

    await user.tab()
    await user.tab()
    expect(screen.getByRole('button', { name: 'Retry' })).toHaveFocus()
    await user.keyboard('{Enter}')

    expect(onRetry).toHaveBeenCalledOnce()
    expect(screen.getByRole('alert')).toHaveTextContent('Upload failed')
  })

  it('keeps disabled FileDropzone buttons out of the tab order', async () => {
    await expectStaticContentDoesNotTakeFocus(
      <FileDropzone capture="environment" disabled label="Add document" />,
    )
  })

  it('does not add Badge to the tab order', async () => {
    await expectStaticContentDoesNotTakeFocus(<Badge>Verified</Badge>)
  })

  it('does not add StatusPill to the tab order', async () => {
    await expectStaticContentDoesNotTakeFocus(
      <StatusPill label="Pending review" variant="pending" />,
    )
  })

  it('does not add Card to the tab order', async () => {
    await expectStaticContentDoesNotTakeFocus(<Card>Application summary</Card>)
  })

  it('moves Tabs with arrow keys', async () => {
    const user = userEvent.setup()
    render(
      <Tabs
        items={[
          { id: 'profile', label: 'Profile', content: 'Profile details' },
          { id: 'documents', label: 'Documents', content: 'Verified documents' },
        ]}
        label="Application"
      />,
    )

    await user.tab()
    await user.keyboard('{ArrowRight}')

    expect(screen.getByRole('tab', { name: 'Documents' })).toHaveFocus()
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Verified documents')
  })

  it('traps and restores focus in Dialog and closes it with Escape', async () => {
    const user = userEvent.setup()

    function DialogDemo() {
      const [open, setOpen] = useState(false)
      return (
        <>
          <button onClick={() => setOpen(true)} type="button">
            Open dialog
          </button>
          <Dialog onClose={() => setOpen(false)} open={open} title="Review application">
            <button type="button">Continue</button>
          </Dialog>
        </>
      )
    }

    render(<DialogDemo />)
    await user.tab()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('dialog')).toBeVisible()
    await user.keyboard('{Shift>}{Tab}{/Shift}')
    expect(screen.getByRole('button', { name: 'Continue' })).toHaveFocus()
    await user.keyboard('{Escape}')

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Open dialog' })).toHaveFocus()
  })

  it('closes Dialog when the backdrop is clicked', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(<Dialog onClose={onClose} open title="Review application" />)

    await user.click(screen.getByRole('dialog').parentElement)

    expect(onClose).toHaveBeenCalledOnce()
  })

  it('traps and restores focus in Drawer and closes it with Escape', async () => {
    const user = userEvent.setup()

    function DrawerDemo() {
      const [open, setOpen] = useState(false)
      return (
        <>
          <button onClick={() => setOpen(true)} type="button">
            Open drawer
          </button>
          <Drawer onClose={() => setOpen(false)} open={open} title="Application filters">
            <button type="button">Apply filters</button>
          </Drawer>
        </>
      )
    }

    render(<DrawerDemo />)
    await user.tab()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('dialog')).toBeVisible()
    await user.keyboard('{Shift>}{Tab}{/Shift}')
    expect(screen.getByRole('button', { name: 'Apply filters' })).toHaveFocus()
    await user.keyboard('{Escape}')

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Open drawer' })).toHaveFocus()
  })

  it('does not add Toast to the tab order', async () => {
    await expectStaticContentDoesNotTakeFocus(<Toast title="Saved">Changes saved.</Toast>)
  })

  it('keeps Tooltip text described by its keyboard-focusable trigger', async () => {
    const user = userEvent.setup()
    render(
      <Tooltip content="Help text">
        <button type="button">Help</button>
      </Tooltip>,
    )

    await user.tab()

    expect(screen.getByRole('button', { name: 'Help' })).toHaveFocus()
    expect(screen.getByRole('button', { name: 'Help' })).toHaveAccessibleDescription('Help text')
    expect(screen.getByRole('tooltip')).toHaveAttribute('data-state', 'open')
  })

  it('dismisses Tooltip with Escape and reopens it on the next focus', async () => {
    const user = userEvent.setup()
    render(
      <>
        <Tooltip content="Help text">
          <button type="button">Help</button>
        </Tooltip>
        <button type="button">Next</button>
      </>,
    )

    await user.tab()
    expect(screen.getByRole('tooltip')).toHaveAttribute('data-state', 'open')
    await user.keyboard('{Escape}')
    expect(screen.getByRole('tooltip')).toHaveAttribute('data-state', 'closed')
    expect(screen.getByRole('button', { name: 'Help' })).toHaveFocus()

    await user.tab()
    expect(screen.getByRole('tooltip')).toHaveAttribute('data-state', 'closed')
    await user.tab({ shift: true })
    expect(screen.getByRole('tooltip')).toHaveAttribute('data-state', 'open')
  })

  it('closes only the Combobox list on Escape inside a Dialog', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(
      <Dialog onClose={onClose} open title="Forward application">
        <Combobox label="District" options={districts} />
      </Dialog>,
    )

    // Focus starts on the dialog's close button; Tab reaches the combobox.
    await user.tab()
    expect(screen.getByRole('combobox', { name: 'District' })).toHaveFocus()
    await user.keyboard('{ArrowDown}')
    expect(screen.getByRole('listbox', { name: 'District' })).toBeInTheDocument()

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()

    await user.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('marks the chosen Combobox option as selected', async () => {
    const user = userEvent.setup()
    render(<Combobox label="District" options={districts} value="parvathipuram" />)

    await user.tab()
    await user.keyboard('{ArrowDown}')

    expect(screen.getByRole('option', { name: 'Parvathipuram Manyam' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(screen.getByRole('option', { name: 'Alluri Sitharama Raju' })).toHaveAttribute(
      'aria-selected',
      'false',
    )
  })

  it('sorts Table rows when the header receives Enter', async () => {
    const user = userEvent.setup()
    render(
      <Table
        columns={[{ key: 'name', header: 'Student name', sortable: true }]}
        label="Students"
        rows={[
          { id: 'b', name: 'Zoe' },
          { id: 'a', name: 'Asha' },
        ]}
      />,
    )

    await user.tab()
    await user.keyboard('{Enter}')

    const rows = screen.getAllByRole('row')
    expect(within(rows[1]).getByText('Asha')).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: /Student name/ })).toHaveAttribute(
      'aria-sort',
      'ascending',
    )

    await user.keyboard(' ')
    expect(within(screen.getAllByRole('row')[1]).getByText('Zoe')).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: /Student name/ })).toHaveAttribute(
      'aria-sort',
      'descending',
    )
  })

  it('makes a scrolling Table region keyboard-focusable before its sort buttons', async () => {
    const user = userEvent.setup()
    render(
      <Table
        columns={[{ key: 'name', header: 'Student name', sortable: true }]}
        label="Students"
        maxHeight={200}
        rows={[{ id: 'a', name: 'Asha' }]}
      />,
    )

    await user.tab()
    expect(screen.getByRole('region', { name: 'Students' })).toHaveFocus()
    await user.tab()
    expect(screen.getByRole('button', { name: /Student name/ })).toHaveFocus()
  })

  it('renders only visible rows of a virtualised Table and keeps the full row count', async () => {
    const user = userEvent.setup()
    const rows = Array.from({ length: 1000 }, (_, index) => ({
      id: `r${index}`,
      name: `Student ${String(index).padStart(4, '0')}`,
    }))
    render(
      <Table
        columns={[{ key: 'name', header: 'Student name', sortable: true }]}
        height={240}
        label="Students"
        rowHeight={48}
        rows={rows}
        virtualized
      />,
    )

    expect(screen.getByRole('table', { name: 'Students' })).toHaveAttribute('aria-rowcount', '1001')
    const rendered = screen.getAllByRole('row').filter((row) => row.getAttribute('aria-rowindex'))
    // Header plus a window of rows, not all 1000.
    expect(rendered.length).toBeLessThan(30)
    expect(rendered[0]).toHaveAttribute('aria-rowindex', '1')
    expect(rendered[1]).toHaveAttribute('aria-rowindex', '2')

    await user.tab()
    await user.tab()
    await user.keyboard('{Enter}{Enter}')
    expect(screen.getByText('Student 0999')).toBeInTheDocument()
  })

  it('shows an empty Table message', () => {
    render(
      <Table
        columns={[{ key: 'name', header: 'Student name' }]}
        emptyLabel="Nothing yet."
        label="Students"
        rows={[]}
      />,
    )
    expect(screen.getByText('Nothing yet.')).toBeInTheDocument()
  })

  it('does not add Timeline items to the tab order', async () => {
    await expectStaticContentDoesNotTakeFocus(
      <Timeline items={[{ id: 'forwarded', title: 'Forwarded to State' }]} />,
    )
  })

  it('activates a Stepper button with Enter', async () => {
    const user = userEvent.setup()
    const onStepChange = vi.fn()
    render(
      <Stepper
        currentStep={1}
        onStepChange={onStepChange}
        steps={[{ label: 'Profile' }, { label: 'Documents' }]}
      />,
    )

    await user.tab()
    await user.keyboard('{Enter}')

    expect(onStepChange).toHaveBeenCalledWith(0)
  })

  it('does not add EmptyState content to the tab order', async () => {
    await expectStaticContentDoesNotTakeFocus(
      <EmptyState heading="No applications" description="Nothing to review." />,
    )
  })

  it('does not add Skeleton content to the tab order and announces loading once', async () => {
    await expectStaticContentDoesNotTakeFocus(<Skeleton label="Loading profile…" lines={2} />)
    expect(screen.getByRole('status')).toHaveTextContent('Loading profile…')
  })

  it('does not add PageHeader content to the tab order and hides its pattern', async () => {
    await expectStaticContentDoesNotTakeFocus(<PageHeader title="Applications" />)
    expect(screen.getByRole('heading', { level: 1, name: 'Applications' })).toBeInTheDocument()
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })

  it('dismisses a Toast from the keyboard', async () => {
    const user = userEvent.setup()
    const onDismiss = vi.fn()
    render(
      <Toast onDismiss={onDismiss} title="Saved">
        Changes saved.
      </Toast>,
    )

    await user.tab()
    expect(screen.getByRole('button', { name: 'Dismiss notification' })).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(onDismiss).toHaveBeenCalledOnce()
  })

  it('reports completed Stepper steps to screen readers', () => {
    render(<Stepper currentStep={1} steps={[{ label: 'Profile' }, { label: 'Documents' }]} />)
    expect(screen.getByRole('button', { name: /Profile \(completed\)/ })).toBeEnabled()
    expect(screen.getByRole('button', { name: /Documents/ })).toHaveAttribute(
      'aria-current',
      'step',
    )
  })

  it('opens CommandPalette with Ctrl+K and activates a command with Enter', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    render(<CommandPalette commands={[{ id: 'reports', label: 'View reports', onSelect }]} />)

    await user.tab()
    await user.keyboard('{Control>}k{/Control}')
    expect(screen.getByRole('combobox', { name: 'Search commands' })).toHaveFocus()
    await user.keyboard('{ArrowDown}{Enter}')

    expect(onSelect).toHaveBeenCalledOnce()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('keeps LanguageSwitcher keyboard-focusable and reports changes', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(
      <LanguageSwitcher
        languages={[
          { code: 'en', label: 'English' },
          { code: 'te', label: 'తెలుగు' },
        ]}
        onChange={onChange}
        value="en"
      />,
    )

    await user.tab()
    const languageSelect = screen.getByRole('combobox', { name: 'Language' })
    expect(languageSelect).toHaveFocus()

    await user.selectOptions(languageSelect, 'te')
    expect(onChange).toHaveBeenCalledWith('te')
    expect(screen.getByRole('option', { name: 'తెలుగు' })).toHaveAttribute('lang', 'te')
  })

  it('updates the document language when LanguageSwitcher is asked to', async () => {
    const user = userEvent.setup()
    render(
      <LanguageSwitcher
        languages={[
          { code: 'en', label: 'English' },
          { code: 'hi', label: 'हिन्दी' },
        ]}
        syncDocumentLang
        value="en"
      />,
    )

    await user.selectOptions(screen.getByRole('combobox', { name: 'Language' }), 'hi')
    expect(document.documentElement.lang).toBe('hi')
    document.documentElement.lang = ''
  })
})
