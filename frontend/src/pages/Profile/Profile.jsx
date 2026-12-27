import ProfileSheet from "../../components/ProfileSheet/ProfileSheet"
import { FiCamera, FiEdit2 } from "react-icons/fi"
import { updateProfile, uploadPhoto } from "../../api/employeeApi"
const personal = [
  "phone:tel:Phone:optional",
  ["gender", ["Female", "Male", "Other"], "Gender", "optional"],
  "birthDate:date:Birth Date:optional",
  "address:text:Address:optional",
  "city:text:City:optional",
  "state:text:State:optional",
  "pin:text:Pin:optional",
]
function Photo({ run, notify }) {
  return (
    <label className="photo">
      <FiCamera aria-hidden="true" /> Upload photo
      <input
        type="file"
        className="sr-only"
        accept="image/jpeg,image/png"
        onChange={(e) => {
          const file = e.target.files[0]
          e.target.value = ""
          if (!file) return
          if (file.size > 2097152 || !["image/jpeg", "image/png"].includes(file.type))
            return notify("Choose a JPEG or PNG up to 2 MB")
          const data = new FormData()
          data.append("photo", file)
          run(() => uploadPhoto(undefined, data), "Photo updated").catch(() => {})
        }}
      />
    </label>
  )
}
export default function Profile({ user, edit, run, notify, settings, manager }) {
  return (
    <ProfileSheet user={user} manager={manager} settings={settings}>
      <Photo run={run} notify={notify} />
      <button className="primary" onClick={() => edit({
        title: "Personal information",
        fields: personal,
        initial: user,
        submit: updateProfile,
      })}>
        <FiEdit2 aria-hidden="true" /> Edit profile
      </button>
    </ProfileSheet>
  )
}
