import {type Role} from './catalog';
export const staffDirectory: {username:string;name:string;department:Role;departmentName:string;accessLevel:string;head?:string}[] = [
  {
    "username": "admin",
    "name": "Administrator",
    "department": "admin",
    "departmentName": "Administration",
    "accessLevel": "admin"
  },
  {
    "username": "rashel.ahmed",
    "name": "Mr. Rashel Ahmed",
    "department": "warehouse",
    "departmentName": "Warehouse",
    "accessLevel": "head"
  },
  {
    "username": "warehouse.op1",
    "name": "Operator 1 — Warehouse",
    "department": "warehouse",
    "departmentName": "Warehouse",
    "accessLevel": "operator",
    "head": "Mr. Rashel Ahmed"
  },
  {
    "username": "warehouse.op2",
    "name": "Operator 2 — Warehouse",
    "department": "warehouse",
    "departmentName": "Warehouse",
    "accessLevel": "operator",
    "head": "Mr. Rashel Ahmed"
  },
  {
    "username": "amin.lowcare",
    "name": "Mr. Amin",
    "department": "production_low",
    "departmentName": "Production Low-care",
    "accessLevel": "head"
  },
  {
    "username": "lowcare.op1",
    "name": "Operator 1 — Production Low-care",
    "department": "production_low",
    "departmentName": "Production Low-care",
    "accessLevel": "operator",
    "head": "Mr. Amin"
  },
  {
    "username": "lowcare.op2",
    "name": "Operator 2 — Production Low-care",
    "department": "production_low",
    "departmentName": "Production Low-care",
    "accessLevel": "operator",
    "head": "Mr. Amin"
  },
  {
    "username": "shikha.highcare",
    "name": "Ms. Shikha",
    "department": "production_high",
    "departmentName": "Production High-care",
    "accessLevel": "head"
  },
  {
    "username": "highcare.op1",
    "name": "Operator 1 — Production High-care",
    "department": "production_high",
    "departmentName": "Production High-care",
    "accessLevel": "operator",
    "head": "Ms. Shikha"
  },
  {
    "username": "highcare.op2",
    "name": "Operator 2 — Production High-care",
    "department": "production_high",
    "departmentName": "Production High-care",
    "accessLevel": "operator",
    "head": "Ms. Shikha"
  },
  {
    "username": "helal.qc",
    "name": "Mr. Helal",
    "department": "qc",
    "departmentName": "QC",
    "accessLevel": "head"
  },
  {
    "username": "qc.op1",
    "name": "Operator 1 — QC",
    "department": "qc",
    "departmentName": "QC",
    "accessLevel": "operator",
    "head": "Mr. Helal"
  },
  {
    "username": "qc.op2",
    "name": "Operator 2 — QC",
    "department": "qc",
    "departmentName": "QC",
    "accessLevel": "operator",
    "head": "Mr. Helal"
  },
  {
    "username": "ismail.rd",
    "name": "Mr. Ismail",
    "department": "rd",
    "departmentName": "R&D",
    "accessLevel": "head"
  },
  {
    "username": "rd.op1",
    "name": "Operator 1 — R&D",
    "department": "rd",
    "departmentName": "R&D",
    "accessLevel": "operator",
    "head": "Mr. Ismail"
  },
  {
    "username": "rd.op2",
    "name": "Operator 2 — R&D",
    "department": "rd",
    "departmentName": "R&D",
    "accessLevel": "operator",
    "head": "Mr. Ismail"
  },
  {
    "username": "kalam.engineering",
    "name": "Mr. Kalam",
    "department": "engineering",
    "departmentName": "Engineering",
    "accessLevel": "head"
  },
  {
    "username": "engineering.op1",
    "name": "Operator 1 — Engineering",
    "department": "engineering",
    "departmentName": "Engineering",
    "accessLevel": "operator",
    "head": "Mr. Kalam"
  },
  {
    "username": "engineering.op2",
    "name": "Operator 2 — Engineering",
    "department": "engineering",
    "departmentName": "Engineering",
    "accessLevel": "operator",
    "head": "Mr. Kalam"
  },
  {
    "username": "sumaia.lab",
    "name": "Ms. Sumaia",
    "department": "laboratory",
    "departmentName": "Lab",
    "accessLevel": "head"
  },
  {
    "username": "lab.op1",
    "name": "Operator 1 — Lab",
    "department": "laboratory",
    "departmentName": "Lab",
    "accessLevel": "operator",
    "head": "Ms. Sumaia"
  },
  {
    "username": "lab.op2",
    "name": "Operator 2 — Lab",
    "department": "laboratory",
    "departmentName": "Lab",
    "accessLevel": "operator",
    "head": "Ms. Sumaia"
  },
  {
    "username": "wali.logistics",
    "name": "Mr. Wali",
    "department": "logistics",
    "departmentName": "Logistics",
    "accessLevel": "head"
  },
  {
    "username": "logistics.op1",
    "name": "Operator 1 — Logistics",
    "department": "logistics",
    "departmentName": "Logistics",
    "accessLevel": "operator",
    "head": "Mr. Wali"
  },
  {
    "username": "logistics.op2",
    "name": "Operator 2 — Logistics",
    "department": "logistics",
    "departmentName": "Logistics",
    "accessLevel": "operator",
    "head": "Mr. Wali"
  }
];
