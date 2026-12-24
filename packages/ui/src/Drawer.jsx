import { Dialog } from './Dialog.jsx'

export function Drawer({ side = 'right', className = '', ...props }) {
  return (
    <Dialog
      closeLabel="Close drawer"
      overlayClassName={`!items-stretch !p-0 ${side === 'left' ? '!justify-start' : '!justify-end'}`}
      panelClassName={`!m-0 !h-full !max-h-full !w-full !max-w-md !rounded-none ${side === 'left' ? '!rounded-r-2xl' : '!rounded-l-2xl'} ${className}`.trim()}
      {...props}
    />
  )
}
