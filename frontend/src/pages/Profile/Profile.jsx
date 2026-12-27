import Photo from "../../components/ProfileSheet/Photo"
import ProfileSheet from "../../components/ProfileSheet/ProfileSheet"
import { FiEdit2 } from "react-icons/fi"
import { updateProfile } from "../../api/employeeApi"
const personal = [
  "phone:tel:Phone:optional",
  ["gender", ["Female", "Male", "Other"], "Gender", "optional"],
  "birthDate:date:Birth Date:optional",
  "address:text:Address:optional",
  "city:text:City:optional",
  "state:text:State:optional",
  "pin:text:Pin:optional",
]
export default function Profile({ user, edit, run, settings, manager }) {
  return (
    <ProfileSheet user={user} manager={manager} settings={settings}>
      <Photo run={run} edit={edit} user={user} />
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
