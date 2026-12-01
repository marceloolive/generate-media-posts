import { getMessages } from "@/i18n/messages";

import styles from "./loading.module.css";

export default function Loading() {
  return <p className={styles.loading}>{getMessages().loading}</p>;
}
