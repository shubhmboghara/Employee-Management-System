import { Photo, personal } from "../Employees/Employees"
import { Details, person } from "../../components/Table/Table"
import { updateProfile } from "../../api/employeeApi"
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
