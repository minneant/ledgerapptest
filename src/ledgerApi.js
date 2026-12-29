import axios from "axios";

export const WEB_APP_URL =
  "https://script.google.com/macros/s/AKfycbw0kQYuq1Zr5GN3T1yi7vBxrWamsMaB6lBzTMnubGPQMtdQEK1lgs986sun8I5mIU-c/exec";

export const getTransactions = () => axios.get(`${WEB_APP_URL}?action=getTransactions`);
export const getLedger = () => axios.get(`${WEB_APP_URL}?action=getLedger`);
export const getAccounts = (url = WEB_APP_URL) => axios.get(`${url}?action=getAccounts`);
