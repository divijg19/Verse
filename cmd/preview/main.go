//go:build versepreview

// Command preview serves the authoring templates against a disposable export.
package main

import (
	"log"
	"net/http"
	"os"
	"time"

	"github.com/divijg19/Verse/internal/handlers"
)

func main() {
	if len(os.Args) != 2 {
		log.Fatal("expected a disposable collection")
	}
	s := &http.Server{Addr: "127.0.0.1:" + os.Getenv("PORT"), Handler: handlers.Preview(os.Args[1]), ReadHeaderTimeout: 5 * time.Second}
	log.Fatal(s.ListenAndServe())
}
