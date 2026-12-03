import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'

import DoctorsDropzone from '@/components/medask-doctors/chat/DoctorsDropzone.vue'
import { useMedaskDoctorsUiStore } from '@/stores/medaskDoctorsUi'
import { CONVERSATION_DOCUMENT_ALLOWED_EXTENSIONS } from '@/types/medaskDoctors'

vi.mock('@/components/medask-doctors/shared/DoctorsIcon.vue', () => ({
  default: { template: '<span />' },
}))

function mountDropzone() {
  return mount(DoctorsDropzone, {
    props: {
      acceptExtensions: CONVERSATION_DOCUMENT_ALLOWED_EXTENSIONS,
      maxSizeMb: 50,
      label: 'Drop files or click to upload',
    },
  })
}

function buildFile(name: string, size: number = 1024): File {
  return new File([new Uint8Array(size)], name, { type: 'application/pdf' })
}

describe('DoctorsDropzone', (): void => {
  beforeEach((): void => {
    setActivePinia(createPinia())
  })

  afterEach((): void => {
    vi.restoreAllMocks()
  })

  it('applies the is-dragover class on dragenter and clears it on dragleave', async (): Promise<void> => {
    const wrapper = mountDropzone()
    const dropzone = wrapper.find('.doctors-dropzone')

    await dropzone.trigger('dragenter')
    expect(dropzone.classes()).toContain('is-dragover')

    await dropzone.trigger('dragleave')
    expect(dropzone.classes()).not.toContain('is-dragover')
  })

  it('emits files on drop', async (): Promise<void> => {
    const wrapper = mountDropzone()
    const file: File = buildFile('report.pdf')

    await wrapper.find('.doctors-dropzone').trigger('drop', { dataTransfer: { files: [file] } })

    expect(wrapper.emitted('files')).toHaveLength(1)
    expect(wrapper.emitted('files')?.[0]?.[0]).toEqual({ files: [file] })
  })

  it('emits files when the hidden file input changes', async (): Promise<void> => {
    const wrapper = mountDropzone()
    const file: File = buildFile('report.pdf')
    const input = wrapper.find('input[type="file"]')

    Object.defineProperty(input.element, 'files', { value: [file], configurable: true })
    await input.trigger('change')

    expect(wrapper.emitted('files')).toHaveLength(1)
    expect(wrapper.emitted('files')?.[0]?.[0]).toEqual({ files: [file] })
  })

  it('does not emit and shows a toast when the dropped extension is unsupported', async (): Promise<void> => {
    const uiStore = useMedaskDoctorsUiStore()
    const toastSpy = vi.spyOn(uiStore, 'showToast')
    const wrapper = mountDropzone()

    await wrapper
      .find('.doctors-dropzone')
      .trigger('drop', { dataTransfer: { files: [buildFile('book.xlsx')] } })

    expect(wrapper.emitted('files')).toBeUndefined()
    expect(toastSpy).toHaveBeenCalledWith({ message: 'Unsupported file type' })
  })

  it('does not emit and shows a toast when a dropped .doc file is rejected', async (): Promise<void> => {
    const uiStore = useMedaskDoctorsUiStore()
    const toastSpy = vi.spyOn(uiStore, 'showToast')
    const wrapper = mountDropzone()

    await wrapper
      .find('.doctors-dropzone')
      .trigger('drop', { dataTransfer: { files: [buildFile('legacy.doc')] } })

    expect(wrapper.emitted('files')).toBeUndefined()
    expect(toastSpy).toHaveBeenCalledWith({
      message: 'Legacy Word format (.doc) is not supported — save as .docx or PDF',
    })
  })

  it('does not emit and shows a toast when the dropped file exceeds the size cap', async (): Promise<void> => {
    const uiStore = useMedaskDoctorsUiStore()
    const toastSpy = vi.spyOn(uiStore, 'showToast')
    const wrapper = mountDropzone()
    const oversized: File = buildFile('big.pdf')
    Object.defineProperty(oversized, 'size', { value: 51 * 1024 * 1024 })

    await wrapper.find('.doctors-dropzone').trigger('drop', { dataTransfer: { files: [oversized] } })

    expect(wrapper.emitted('files')).toBeUndefined()
    expect(toastSpy).toHaveBeenCalledWith({ message: 'File exceeds the 50 MB limit' })
  })

  it('emits only the accepted files when a drop mixes valid and invalid files', async (): Promise<void> => {
    const uiStore = useMedaskDoctorsUiStore()
    vi.spyOn(uiStore, 'showToast')
    const wrapper = mountDropzone()
    const valid: File = buildFile('report.pdf')
    const invalid: File = buildFile('book.xlsx')

    await wrapper
      .find('.doctors-dropzone')
      .trigger('drop', { dataTransfer: { files: [valid, invalid] } })

    expect(wrapper.emitted('files')).toHaveLength(1)
    expect(wrapper.emitted('files')?.[0]?.[0]).toEqual({ files: [valid] })
  })

  it('renders the label and the format/size hint text', (): void => {
    const wrapper = mountDropzone()

    expect(wrapper.find('.doctors-dropzone-title').text()).toBe('Drop files or click to upload')
    expect(wrapper.find('.doctors-dropzone-hint').text()).toContain('up to 50 MB each')
    expect(wrapper.find('.doctors-dropzone-hint').text()).not.toContain('DOC,')
  })
})
