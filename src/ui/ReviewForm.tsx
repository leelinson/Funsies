'use client'
import { Modal } from './kit'
import { useUni } from './store'

export function ReviewForm({ id }: { id: string }) {
  const { go } = useUni()
  return <Modal title="Write a review" label="Write a review" onClose={() => go({ review: undefined }, true)}><p>{id}</p></Modal>
}
