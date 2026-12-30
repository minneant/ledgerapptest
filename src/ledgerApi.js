import axios from "axios";

export const WEB_APP_URL = process.env.REACT_APP_WEB_APP_URL;

export const getTransactions = () => axios.get(`${WEB_APP_URL}?action=getTransactions`);
export const getLedger = () => axios.get(`${WEB_APP_URL}?action=getLedger`);
export const getAccounts = (url = WEB_APP_URL) => axios.get(`${url}?action=getAccounts`);
