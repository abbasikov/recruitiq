"use client";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useState } from "react";
import { X } from "lucide-react";

const schema = z.object({
  title: z.string().min(2, "Title required"),
  department: z.string().optional(),
  location: z.string().optional(),
  employment_type: z.enum(["full_time", "part_time", "contract", "internship", "freelance"]),
  salary_min: z.coerce.number().optional(),
  salary_max: z.coerce.number().optional(),
  description: z.string().optional(),
  requirements: z.string().optional(),
  status: z.enum(["draft", "open", "closed", "paused"]),
});

export type JobFormData = z.infer<typeof schema> & { skills: string[] };

interface Props {
  defaultValues?: Partial<JobFormData>;
  onSubmit: (data: JobFormData) => void;
  isLoading?: boolean;
}

export function JobForm({ defaultValues, onSubmit, isLoading }: Props) {
  const [skills, setSkills] = useState<string[]>(defaultValues?.skills || []);
  const [skillInput, setSkillInput] = useState("");

  const { register, handleSubmit, formState: { errors } } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: {
      employment_type: "full_time",
      status: "draft",
      ...defaultValues,
    },
  });

  const addSkill = () => {
    const s = skillInput.trim();
    if (s && !skills.includes(s)) {
      setSkills([...skills, s]);
      setSkillInput("");
    }
  };

  const removeSkill = (s: string) => setSkills(skills.filter((x) => x !== s));

  const handleFormSubmit = (data: z.infer<typeof schema>) => {
    onSubmit({ ...data, skills });
  };

  const inputClass = "w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500";

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="md:col-span-2">
          <label className="block text-sm font-medium text-gray-700 mb-1">Job Title *</label>
          <input {...register("title")} className={inputClass} placeholder="e.g. Senior Software Engineer" />
          {errors.title && <p className="text-red-500 text-xs mt-1">{errors.title.message}</p>}
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Department</label>
          <input {...register("department")} className={inputClass} placeholder="Engineering" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Location</label>
          <input {...register("location")} className={inputClass} placeholder="San Francisco, CA / Remote" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Employment Type</label>
          <select {...register("employment_type")} className={inputClass}>
            <option value="full_time">Full Time</option>
            <option value="part_time">Part Time</option>
            <option value="contract">Contract</option>
            <option value="internship">Internship</option>
            <option value="freelance">Freelance</option>
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
          <select {...register("status")} className={inputClass}>
            <option value="draft">Draft</option>
            <option value="open">Open</option>
            <option value="paused">Paused</option>
            <option value="closed">Closed</option>
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Min Salary (USD)</label>
          <input {...register("salary_min")} type="number" className={inputClass} placeholder="100000" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Max Salary (USD)</label>
          <input {...register("salary_max")} type="number" className={inputClass} placeholder="150000" />
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
        <textarea {...register("description")} rows={5} className={inputClass} placeholder="Describe the role, responsibilities, and your team..." />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Requirements</label>
        <textarea {...register("requirements")} rows={4} className={inputClass} placeholder="Required qualifications, experience, and skills..." />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Required Skills</label>
        <div className="flex gap-2 mb-2">
          <input
            value={skillInput}
            onChange={(e) => setSkillInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addSkill(); } }}
            className={inputClass + " flex-1"}
            placeholder="Add a skill and press Enter"
          />
          <button type="button" onClick={addSkill} className="px-3 py-2 bg-gray-100 hover:bg-gray-200 rounded-lg text-sm font-medium">
            Add
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {skills.map((s) => (
            <span key={s} className="flex items-center gap-1 bg-violet-50 text-violet-700 text-xs px-2.5 py-1 rounded-full">
              {s}
              <button type="button" onClick={() => removeSkill(s)}>
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={isLoading}
          className="bg-violet-600 hover:bg-violet-700 text-white px-6 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
        >
          {isLoading ? "Saving..." : "Save Job"}
        </button>
      </div>
    </form>
  );
}
