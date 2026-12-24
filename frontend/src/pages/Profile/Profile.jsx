import { Details, person } from "../../components/Table/Table"
import { updateProfile, uploadPhoto } from "../../api/employeeApi"
const personal = [
  "phone:tel",
  ["gender", ["Female", "Male", "Other"]],
  "birthDate:date",
  "address",
  "city",
  "state",
  "pin",
]
function Photo({ run }) {
  return (
    <label className="photo">
      Upload photo
      <input
        type="file"
        className="sr-only"
        accept="image/jpeg,image/png"
        onChange={(e) => {
          const file = e.target.files[0]
          if (!file) return
          if (file.size > 2097152 || !["image/jpeg", "image/png"].includes(file.type))
            return alert("Choose a JPEG or PNG up to 2 MB")
          const data = new FormData()
          data.append("photo", file)
          run(() => uploadPhoto(undefined, data)).catch((e) => alert(e.message))
        }}
      />
    </label>
  )
}
export default function Profile({ user, edit, run }) {
  return (
    <section className="panel max-w-2xl">
      <div className="row flex-wrap">
        {person(user)}
        <Photo run={run} />
        <button
          className="primary"
          onClick={() =>
            edit({
              title: "Personal information",
              fields: personal,
              initial: user,
              submit: updateProfile,
            })
          }
        >
          Edit profile
        </button>
      </div>
      <Details record={user} />
    </section>
  )
}
