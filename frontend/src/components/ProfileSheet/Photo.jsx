import { useEffect, useState } from "react"
import { FiCamera } from "react-icons/fi"
import { uploadPhoto } from "../../api/employeeApi"

function PhotoForm({ id, run, name }) {
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState("")
  const [error, fail] = useState("")
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!file) return
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      if (image.width < 400 || image.height < 400)
        fail("Choose a larger photo. Both sides must be at least 400 pixels.")
      else if (image.width * image.height > 25000000)
        fail("Reduce the photo to 25 megapixels or less.")
      else setPreview(url)
    }
    image.onerror = () => fail("Could not open the image. Choose a different JPG or PNG.")
    image.src = url
    return () => {
      image.onload = image.onerror = null
      URL.revokeObjectURL(url)
    }
  }, [file])
  function choose(event) {
    const next = event.target.files[0]
    event.target.value = ""
    if (!next) return
    setPreview("")
    setFile(null)
    fail("")
    if (!["image/jpeg", "image/png"].includes(next.type) || next.size > 2097152)
      return fail("Choose a JPG or PNG up to 2 MB.")
    setFile(next)
  }
  async function save() {
    if (!preview || busy) return
    setBusy(true)
    fail("")
    const data = new FormData()
    data.append("photo", file)
    try {
      await run(() => uploadPhoto(id, data), "Profile and ID photo updated")
    } catch (err) {
      fail(err.message)
      setBusy(false)
    }
  }
  return (
    <div className="grid gap-4 text-center">
      <div className="wrap-anywhere">
        <strong>{name}</strong>
        <p>Choose a clear, centred headshot for the profile and ID card.</p>
      </div>
      {preview ? (
        <img src={preview} alt="Square ID card preview" className="mx-auto size-44 rounded-2xl object-cover bg-white" />
      ) : (
        <div className="mx-auto grid size-36 place-items-center rounded-2xl border border-dashed border-violet-300 bg-violet-50 text-violet-700">
          <FiCamera size={36} aria-hidden="true" />
        </div>
      )}
      <label className="photo justify-self-center cursor-pointer">
        {preview ? "Choose another photo" : "Choose photo"}
        <input type="file" className="sr-only" accept="image/jpeg,image/png" disabled={busy} onChange={choose} />
      </label>
      <p>JPG or PNG · Up to 2 MB · 400 × 400 px minimum<br />Saved as a 400 × 400 px square.</p>
      {error && <p role="alert">{error}</p>}
      <button type="button" className="primary" disabled={!preview || busy} aria-busy={busy} onClick={save}>
        {busy ? "Saving photo…" : "Save photo"}
      </button>
    </div>
  )
}

export default function Photo({ id, run, edit, user }) {
  return (
    <button type="button" className="btn-outline" onClick={() => edit({
      title: "Profile photo",
      content: <PhotoForm id={id} run={run} name={user.name} />,
    })}>
      <FiCamera aria-hidden="true" />{user.image ? "Change photo" : "Upload photo"}
    </button>
  )
}
